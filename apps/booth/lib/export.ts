import { createHash } from "node:crypto";
import type { Result, Schedule, Session } from "@ghost-narrator/core";
import { authorizeProject, buildExport, err, ok, schedule } from "@ghost-narrator/core";
import { claimGeneration } from "./gate";
import { clientAddress } from "./invite";
import { DOWNLOAD_SECONDS } from "./limits";
import { scheduleInput } from "./schedule";
import type { BoothRepository, StoredCue } from "./repository/types";
import { EMPTY_TIMELINE } from "./repository/types";
import {
  acquireIdempotency,
  completedIdempotency,
  idempotencyScope,
  isReplayable,
} from "./idempotency";
import type { ObjectStorage } from "./storage";
import { workerFromEnv } from "./worker";
import type { WorkerCaller } from "./worker";

/** Export requests per client address per minute, and from all clients per minute (F14). */
export const EXPORT_REQUESTS_PER_ADDRESS_MINUTE = 30;
export const EXPORT_REQUESTS_PER_MINUTE = 300;

/**
 * The two counters one export takes (F14). A caller that drops its cookie gets a fresh session on
 * every POST, so the session write limit alone cannot bound anonymous S3 writes. These use the same
 * address and global pattern as the invite and CSP report routes.
 */
export function exportRequestKeys(
  request: Request,
  now: Date,
): Array<{ key: string; limit: number }> {
  const minute = now.toISOString().slice(0, 16);
  return [
    {
      key: `EXPORT#addr#${clientAddress(request)}#${minute}`,
      limit: EXPORT_REQUESTS_PER_ADDRESS_MINUTE,
    },
    { key: `EXPORT#all#${minute}`, limit: EXPORT_REQUESTS_PER_MINUTE },
  ];
}

const MIXER_UNAVAILABLE = "The audio mix is not available on this server.";

/** One approved cue in the mix: its scheduled window in the video and the key of its measured audio. */
export interface MixCue {
  cueId: string;
  startMs: number;
  endMs: number;
  audioKey: string;
}

/** The audio mix runs in the worker. The Booth asks for it and receives the object key. */
export interface AudioMixer {
  /** False when no worker runs the mix. Such a request is refused before a generation slot is used. */
  readonly configured: boolean;
  /** Mix the approved cues of a project into the original audio. Returns the mixed object key. */
  mix(input: { projectId: string; cues: readonly MixCue[] }): Promise<Result<string>>;
}

/** Used when no worker is configured for the mix. It returns a coded error and starts nothing. */
export function unavailableMixer(): AudioMixer {
  return {
    configured: false,
    async mix() {
      return err("E_FFMPEG", MIXER_UNAVAILABLE);
    },
  };
}

/**
 * The mix through the Worker's synchronous `mix` event (REQ-EXP-006). The reply must name the
 * project's mix key, because the Booth presigns only that key. Any other reply is refused.
 */
export function workerMixer(worker: WorkerCaller): AudioMixer {
  return {
    configured: true,
    async mix(input) {
      const reply = await worker.call(
        {
          kind: "mix",
          projectId: input.projectId,
          cues: input.cues,
        },
        "E_FFMPEG",
      );
      if (!reply.ok) return reply;
      const key = (reply.value as { key?: unknown } | null | undefined)?.key;
      if (typeof key !== "string" || key !== exportKeys(input.projectId).mix) {
        return err("E_FFMPEG", "The worker did not return the expected mix file.");
      }
      return ok(key);
    },
  };
}

/** The mixer for this server: the worker when WORKER_FUNCTION_NAME is set, otherwise unavailable. */
export function mixerFromEnv(worker: WorkerCaller | null = workerFromEnv()): AudioMixer {
  return worker ? workerMixer(worker) : unavailableMixer();
}

export function exportKeys(projectId: string) {
  return {
    vtt: `projects/${projectId}/exports/export.vtt`,
    sidecar: `projects/${projectId}/exports/export.sidecar.json`,
    mix: `projects/${projectId}/exports/export.mix.m4a`,
  };
}

/** The key of a cue's rendered audio. The Worker writes it with this name (worker measure/types). */
export function cueAudioKey(projectId: string, cueId: string, measuredHash: string): string {
  return `audio/${projectId}/${cueId}/${measuredHash}.mp3`;
}

export interface ExportDeps {
  repo: BoothRepository;
  storage: ObjectStorage;
  mixer: AudioMixer;
  cap: number;
  now: Date;
}

export interface ExportLinks {
  vtt: string;
  sidecar: string;
  /** Null unless the mix was asked for and produced. */
  mix: string | null;
}

/**
 * Builds the WebVTT and the extended sidecar from the server schedule (REQ-EXP-001, REQ-EXP-003).
 * Refused with E_EXPORT_BLOCKED when an approved cue is unplaced, and with E_VALIDATION when no
 * approved or extended cue exists (both from core). The mix needs a describer and passes the daily
 * cap first (REQ-SEC-007). Visitors may export without the mix (the route matrix). The VTT and
 * sidecar are written only after every check passes, so a refusal never leaves orphaned objects, and
 * a request with an idempotency key returns its first result on a retry (F13).
 */
export async function exportProject(
  deps: ExportDeps,
  session: Session,
  projectId: string,
  input: { includeMix: boolean; idempotencyKey?: string | undefined },
): Promise<Result<ExportLinks>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "read");
  if (!auth.ok) return auth;
  if (input.includeMix && session.class !== "describer") {
    return err("E_AUTH_INVITE", "Enter the invite code to make an audio mix.");
  }

  // A keyed idempotency record returns the first result for a retry (F13). Without a key the route
  // behaves exactly as before, so a caller that does not deduplicate keeps its existing behaviour.
  const scope = exportScope(session, projectId, input);
  if (scope !== null) {
    const prior = await deps.repo.getIdempotency(scope);
    if (isReplayable(prior, deps.now.getTime())) return ok(prior.response as ExportLinks);
  }

  const cues: StoredCue[] = await deps.repo.listCues(projectId);
  const timeline = (await deps.repo.getTimeline(projectId)) ?? EMPTY_TIMELINE;
  const scheduleArgs = scheduleInput(auth.value.durationMs, timeline, cues);
  const scheduled = schedule(scheduleArgs);
  if (!scheduled.ok) return scheduled;
  const built = buildExport({ ...scheduleArgs, schedule: scheduled.value });
  if (!built.ok) return built;
  if (input.includeMix && !deps.mixer.configured) return err("E_FFMPEG", MIXER_UNAVAILABLE);
  const plan = input.includeMix ? mixCuesFor(projectId, cues, scheduled.value) : null;
  if (plan && !plan.ok) return plan;

  // Claim before the paid generation and the mix call, so concurrent identical exports do not both
  // spend a slot or write objects (BUG-006). The claim holds no replayable response (BUG-005).
  // The record lives only as long as the links it holds; after that a replay would be a dead link.
  const expiresAt = new Date(deps.now.getTime() + DOWNLOAD_SECONDS * 1000).toISOString();
  if (scope !== null) {
    const acquired = await acquireIdempotency(deps.repo, scope, expiresAt, deps.now.getTime());
    if (acquired.kind === "replay") return ok(acquired.response as ExportLinks);
    if (acquired.kind === "busy") {
      return err("E_RATE_LIMITED", "A matching request is in progress. Try again shortly.");
    }
  }

  let mix: string | null = null;
  try {
    if (input.includeMix && plan?.ok) {
      const gate = await claimGeneration({
        repo: deps.repo,
        session,
        now: deps.now,
        cap: deps.cap,
      });
      if (!gate.ok) {
        if (scope !== null) await deps.repo.releaseIdempotency(scope);
        return gate;
      }
      const mixed = await deps.mixer.mix({ projectId, cues: plan.value });
      if (!mixed.ok) {
        if (scope !== null) await deps.repo.releaseIdempotency(scope);
        return mixed;
      }
      mix = await deps.storage.presignDownload(mixed.value, DOWNLOAD_SECONDS);
    }

    const keys = exportKeys(projectId);
    await deps.storage.putText(keys.vtt, built.value.vtt, "text/vtt; charset=utf-8");
    await deps.storage.putText(
      keys.sidecar,
      JSON.stringify(built.value.sidecar, null, 2),
      "application/json; charset=utf-8",
    );

    const links: ExportLinks = {
      vtt: await deps.storage.presignDownload(keys.vtt, DOWNLOAD_SECONDS),
      sidecar: await deps.storage.presignDownload(keys.sidecar, DOWNLOAD_SECONDS),
      mix,
    };
    if (scope !== null) {
      if (!(await deps.repo.finalizeIdempotency(scope, completedIdempotency(links, expiresAt)))) {
        const done = await deps.repo.getIdempotency(scope);
        if (isReplayable(done, deps.now.getTime())) return ok(done.response as ExportLinks);
        return err("E_INTERNAL", "The export claim was completed elsewhere.");
      }
    }
    return ok(links);
  } catch (error) {
    if (scope !== null) await deps.repo.releaseIdempotency(scope);
    throw error;
  }
}

/** The idempotency scope for one export request, or null when the caller sent no key (F13). */
function exportScope(
  session: Session,
  projectId: string,
  input: { includeMix: boolean; idempotencyKey?: string | undefined },
): string | null {
  if (input.idempotencyKey === undefined) return null;
  const hashed = createHash("sha256").update(input.idempotencyKey).digest("hex").slice(0, 32);
  return idempotencyScope(
    projectId,
    session.id,
    "export",
    input.includeMix ? "mix" : "vtt",
    hashed,
  );
}

/**
 * The approved cues of the mix, each with its scheduled window and the key of its measured audio
 * (REQ-EXP-006). Extended cues are left out (A-11). A cue with no window or no audio is refused, so
 * the Worker never mixes a cue at a guessed position.
 */
export function mixCuesFor(
  projectId: string,
  cues: readonly StoredCue[],
  scheduled: Schedule,
): Result<MixCue[]> {
  const windows = new Map(scheduled.placed.map((p) => [p.cueId, p]));
  const out: MixCue[] = [];
  for (const cue of cues) {
    if (cue.status !== "approved") continue;
    const window = windows.get(cue.id);
    if (!window) {
      return err("E_EXPORT_BLOCKED", "An approved cue is not placed, so the mix cannot be built.");
    }
    if (cue.measuredHash === undefined) {
      return err("E_AUDIO_UNAVAILABLE", "This cue has no measured audio yet.");
    }
    out.push({
      cueId: cue.id,
      startMs: window.start,
      endMs: window.end,
      audioKey: cueAudioKey(projectId, cue.id, cue.measuredHash),
    });
  }
  if (out.length === 0) return err("E_VALIDATION", "There are no approved cues to mix.");
  return ok(out);
}

/**
 * A short-lived link to the audio of one cue, for the object whose key matches the cue's current
 * measurement hash (REQ-STU-010). The route never renders audio and makes no paid call. A missing
 * object is `E_AUDIO_UNAVAILABLE` (503).
 */
export async function cueAudioUrl(
  deps: Pick<ExportDeps, "repo" | "storage">,
  session: Session,
  projectId: string,
  cueId: string,
): Promise<Result<{ url: string; expiresInSeconds: number }>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "read");
  if (!auth.ok) return auth;
  const cue = (await deps.repo.listCues(projectId)).find((c) => c.id === cueId);
  if (!cue) return err("E_NOT_FOUND", "Cue not found.");
  if (cue.measuredHash === undefined) {
    return err("E_AUDIO_UNAVAILABLE", "This cue has no measured audio yet.");
  }
  const key = cueAudioKey(projectId, cueId, cue.measuredHash);
  if (!(await deps.storage.exists(key))) {
    return err("E_AUDIO_UNAVAILABLE", "The audio for this cue is not in storage.");
  }
  return ok({
    url: await deps.storage.presignDownload(key, DOWNLOAD_SECONDS),
    expiresInSeconds: DOWNLOAD_SECONDS,
  });
}

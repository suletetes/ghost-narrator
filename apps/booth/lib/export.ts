import type { Result, Session } from "@ghost-narrator/core";
import { authorizeProject, buildExport, err, ok, schedule } from "@ghost-narrator/core";
import { claimGeneration } from "./gate";
import { scheduleInput } from "./schedule";
import type { BoothRepository, StoredCue } from "./repository/types";
import { EMPTY_TIMELINE } from "./repository/types";
import type { ObjectStorage } from "./storage";

/** Download links expire after 300 seconds (REQ-SEC-006, A-16). */
export const DOWNLOAD_SECONDS = 300;

const MIXER_UNAVAILABLE = "The audio mix is not available on this server.";

/** The audio mix runs in the worker. The Booth asks for it and receives the object key. */
export interface AudioMixer {
  /** False when no worker runs the mix. Such a request is refused before a generation slot is used. */
  readonly configured: boolean;
  /** Mix the approved cues of a project into the original audio. Returns the mixed object key. */
  mix(input: { projectId: string; cueIds: readonly string[] }): Promise<Result<string>>;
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

export function exportKeys(projectId: string) {
  return {
    vtt: `projects/${projectId}/exports/export.vtt`,
    sidecar: `projects/${projectId}/exports/export.sidecar.json`,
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
 * cap first (REQ-SEC-007). Visitors may export without the mix (the route matrix).
 */
export async function exportProject(
  deps: ExportDeps,
  session: Session,
  projectId: string,
  input: { includeMix: boolean },
): Promise<Result<ExportLinks>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "read");
  if (!auth.ok) return auth;
  if (input.includeMix && session.class !== "describer") {
    return err("E_AUTH_INVITE", "Enter the invite code to make an audio mix.");
  }
  const cues: StoredCue[] = await deps.repo.listCues(projectId);
  const timeline = (await deps.repo.getTimeline(projectId)) ?? EMPTY_TIMELINE;
  const scheduleArgs = scheduleInput(auth.value.durationMs, timeline, cues);
  const scheduled = schedule(scheduleArgs);
  if (!scheduled.ok) return scheduled;
  const built = buildExport({ ...scheduleArgs, schedule: scheduled.value });
  if (!built.ok) return built;

  const keys = exportKeys(projectId);
  await deps.storage.putText(keys.vtt, built.value.vtt, "text/vtt; charset=utf-8");
  await deps.storage.putText(
    keys.sidecar,
    JSON.stringify(built.value.sidecar, null, 2),
    "application/json; charset=utf-8",
  );

  let mix: string | null = null;
  if (input.includeMix) {
    // Checked before the gate, so a mix that cannot run does not use the day's generation slots.
    if (!deps.mixer.configured) return err("E_FFMPEG", MIXER_UNAVAILABLE);
    const gate = await claimGeneration({ repo: deps.repo, session, now: deps.now, cap: deps.cap });
    if (!gate.ok) return gate;
    const approved = cues.filter((c) => c.status === "approved").map((c) => c.id);
    const mixed = await deps.mixer.mix({ projectId, cueIds: approved });
    if (!mixed.ok) return mixed;
    mix = await deps.storage.presignDownload(mixed.value, DOWNLOAD_SECONDS);
  }

  return ok({
    vtt: await deps.storage.presignDownload(keys.vtt, DOWNLOAD_SECONDS),
    sidecar: await deps.storage.presignDownload(keys.sidecar, DOWNLOAD_SECONDS),
    mix,
  });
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

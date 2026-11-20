import type { Project, Result, Session } from "@ghost-narrator/core";
import { authorizeProject, err, ok } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";
import { MEASURER_NOT_CONFIGURED, RATE_MAX, RATE_MIN, isRateAllowed } from "./cue-measure";
import type { BoothCueMeasurer } from "./cue-measure";
import { claimGeneration } from "./gate";
import {
  acquireIdempotency,
  completedIdempotency,
  idempotencyScope,
  isReplayable,
} from "./idempotency";
import { REMEASURE_MAX_CUES, REMEASURE_WALL_CLOCK_BUDGET_MS } from "./limits";
import { IDEMPOTENCY_WINDOW_MS, WRITES_PER_MINUTE } from "./transition";
import { publicProject, validateCast } from "./projects";
import type { BoothRepository, CueWrite } from "./repository/types";
import { VersionConflictError } from "./repository/types";

export interface SettingsDeps {
  repo: BoothRepository;
  measurer: BoothCueMeasurer;
  voiceIds: readonly string[];
  cap: number;
  now: Date;
  /** Wall-clock budget for the paid re-measure loop. Defaults to REMEASURE_WALL_CLOCK_BUDGET_MS (F10). */
  remeasureBudgetMs?: number;
  /** Monotonic clock for that budget. Defaults to Date.now; tests can supply a fake. */
  clock?: () => number;
}

export interface SettingsInput {
  voiceId?: string | undefined;
  speakingRate?: number | undefined;
  cast?: readonly string[] | undefined;
}

export interface PatchProjectResult {
  project: ReturnType<typeof publicProject>;
  /** True when the budget stopped the loop early. The caller can resend the same settings to resume. */
  partial?: boolean;
  /** Cues measured in this pass and cues still needing the target voice and rate. */
  remeasured?: number;
  total?: number;
}

/**
 * `PATCH /api/projects/[id]`. A voice or rate change re-measures every cue before anything is saved
 * (REQ-STU-012, REQ-STU-018, A-12). A cast change alone does not re-measure. The voice must be in
 * POLLY_VOICE_IDS and the rate must be from 0.5 to 2.0. A re-measure is a paid call, so it passes
 * the daily cap first. If any measurement fails, nothing is written. A voice or rate change on a
 * project with more than REMEASURE_MAX_CUES cues is refused before the cap or any paid call. The paid
 * loop stops at a wall-clock budget, saves the cues it already measured, and reports `partial` so the
 * caller can resend the same settings to finish (F10); a retry skips cues already measured for the
 * target voice and rate.
 */
export async function patchProject(
  deps: SettingsDeps,
  session: Session,
  projectId: string,
  input: SettingsInput,
): Promise<Result<PatchProjectResult>> {
  const { repo } = deps;
  const project = await repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  const current: Project = auth.value;

  // O3: validate the request before spending a write slot. A malformed voice, rate or cast is not a write.
  if (input.voiceId !== undefined && !deps.voiceIds.includes(input.voiceId)) {
    return err("E_VALIDATION", "The voice is not in the configured voice list.");
  }
  if (input.speakingRate !== undefined && !isRateAllowed(input.speakingRate)) {
    return err("E_VALIDATION", `The speaking rate must be from ${RATE_MIN} to ${RATE_MAX}.`);
  }
  const cast = input.cast === undefined ? undefined : validateCast(input.cast);
  if (cast && !cast.ok) return cast;

  const next: Project = { ...current };
  if (input.voiceId !== undefined) next.voiceId = input.voiceId;
  if (input.speakingRate !== undefined) next.speakingRate = input.speakingRate;
  if (cast?.ok) next.cast = cast.value;

  const remeasure =
    (input.voiceId !== undefined && input.voiceId !== current.voiceId) ||
    (input.speakingRate !== undefined && input.speakingRate !== current.speakingRate);
  const cues = await repo.listCues(projectId);
  if (remeasure && cues.length > REMEASURE_MAX_CUES) {
    return err(
      "E_VALIDATION",
      `A voice or rate change re-measures at most ${REMEASURE_MAX_CUES} cues, and this project has ${cues.length}. Nothing was saved.`,
    );
  }

  const minute = deps.now.toISOString().slice(0, 16);
  if (!(await repo.claimCounter(`WRITE#${session.id}#${minute}`, WRITES_PER_MINUTE))) {
    return err("E_RATE_LIMITED", "Too many requests. Wait a minute.");
  }

  // BUG-006: claim a deterministic scope before the paid re-measure. Two concurrent PATCHes with the
  // same target voice/rate and the same cue versions share one slot, so only one spends the daily
  // generation cap or calls Polly. A resumed pass sees changed cue versions and gets a fresh scope,
  // which keeps the F10 partial-remeasure flow working.
  const voiceId = next.voiceId ?? deps.voiceIds[0] ?? "";
  const rate = next.speakingRate ?? 1;
  const scope = remeasure
    ? idempotencyScope(
        projectId,
        session.id,
        "settings",
        `${voiceId}|${rate}|${cues
          .map((cue) => `${cue.id}:${cue.version}`)
          .sort()
          .join(",")}`,
      )
    : undefined;
  const expiresAt = new Date(deps.now.getTime() + IDEMPOTENCY_WINDOW_MS).toISOString();
  if (scope !== undefined) {
    const stored = await repo.getIdempotency(scope);
    if (isReplayable(stored, deps.now.getTime())) {
      return ok(stored.response as PatchProjectResult);
    }
  }
  let holdsClaim = false;
  if (scope !== undefined) {
    const acquired = await acquireIdempotency(repo, scope, expiresAt, deps.now.getTime());
    if (acquired.kind === "replay") return ok(acquired.response as PatchProjectResult);
    if (acquired.kind === "busy") {
      return err("E_RATE_LIMITED", "A matching settings update is in progress. Try again shortly.");
    }
    holdsClaim = true;
  }

  const settle = async (
    result: Result<PatchProjectResult>,
  ): Promise<Result<PatchProjectResult>> => {
    if (scope === undefined || !holdsClaim) return result;
    if (!result.ok) {
      await repo.releaseIdempotency(scope);
      return result;
    }
    if (!(await repo.finalizeIdempotency(scope, completedIdempotency(result.value, expiresAt)))) {
      const done = await repo.getIdempotency(scope);
      if (isReplayable(done, deps.now.getTime())) return ok(done.response as PatchProjectResult);
      await repo.releaseIdempotency(scope);
      return err("E_INTERNAL", "The settings claim was completed elsewhere.");
    }
    return result;
  };

  try {
    const changes: CueWrite[] = [];
    if (remeasure && cues.length > 0) {
      if (!deps.measurer.configured) return settle(err("E_POLLY", MEASURER_NOT_CONFIGURED));
      const gate = await claimGeneration({ repo, session, now: deps.now, cap: deps.cap });
      if (!gate.ok) return settle(gate);
      const budgetMs = deps.remeasureBudgetMs ?? REMEASURE_WALL_CLOCK_BUDGET_MS;
      const clock = deps.clock ?? Date.now;
      const start = clock();
      let partial = false;
      for (const cue of cues) {
        // A cue already rendered for the target voice and rate was paid for in an earlier pass (F10).
        // The project settings are saved only on a full pass, so a retry with the same voice or rate
        // re-enters here and skips these cues instead of paying for them again.
        if (cue.measuredHash === hashMeasurement(cue.text, voiceId, rate)) continue;
        if (clock() - start >= budgetMs) {
          partial = true;
          break;
        }
        const rendered = await deps.measurer.measureAndRender({
          projectId,
          cueId: cue.id,
          text: cue.text,
          voiceId,
          rate,
        });
        if (!rendered.ok) return settle(rendered);
        changes.push({
          cue: {
            ...cue,
            measuredHash: rendered.value.measuredHash,
            duration: rendered.value.durationMs,
            version: cue.version + 1,
          },
          expectedVersion: cue.version,
        });
      }
      if (partial) {
        // Persist the work already paid for instead of losing it when the route nears its deadline.
        // The project settings stay as they were, so the caller can resend them to resume the rest.
        try {
          await repo.writeCues(projectId, changes);
        } catch (error) {
          if (error instanceof VersionConflictError) {
            return settle(
              err(
                "E_VERSION_CONFLICT",
                "A cue changed while the voice was measured. Nothing was saved.",
              ),
            );
          }
          throw error;
        }
        return settle(
          ok({
            project: publicProject(current),
            partial: true,
            remeasured: changes.length,
            total: cues.length,
          }),
        );
      }
    }

    try {
      await repo.writeCues(projectId, changes);
    } catch (error) {
      if (error instanceof VersionConflictError) {
        return settle(
          err(
            "E_VERSION_CONFLICT",
            "A cue changed while the voice was measured. Nothing was saved.",
          ),
        );
      }
      throw error;
    }
    const owned: Partial<Project> = {};
    if (input.voiceId !== undefined) owned.voiceId = input.voiceId;
    if (input.speakingRate !== undefined) owned.speakingRate = input.speakingRate;
    if (cast?.ok) owned.cast = cast.value;
    let saved: Project;
    try {
      saved = await saveSettings(repo, projectId, owned);
    } catch (error) {
      if (error instanceof VersionConflictError) {
        return settle(
          err(
            "E_VERSION_CONFLICT",
            "The project changed while the settings were saved. Reload and try again.",
          ),
        );
      }
      throw error;
    }
    return settle(ok({ project: publicProject(saved) }));
  } catch (error) {
    // An unexpected failure must not leave a pending claim that blocks retries (BUG-005/006).
    if (scope !== undefined && holdsClaim) await repo.releaseIdempotency(scope);
    throw error;
  }
}

/** Attempts to save the settings before the project is reported as changed too often. */
const SETTINGS_SAVE_ATTEMPTS = 3;

/**
 * Sets only the settings the Booth changed, on the project as it is stored now. The write applies only
 * to the copy it read, so a field the worker saved after the Booth's read (for example the duration)
 * is kept. On a conflict the project is read again and the settings are applied again (V-4).
 */
async function saveSettings(
  repo: BoothRepository,
  projectId: string,
  owned: Partial<Project>,
): Promise<Project> {
  for (let attempt = 1; attempt <= SETTINGS_SAVE_ATTEMPTS; attempt++) {
    const stored = await repo.getProject(projectId);
    if (!stored) throw new VersionConflictError();
    const merged: Project = { ...stored, ...owned };
    try {
      await repo.writeProject(merged, stored);
      return merged;
    } catch (error) {
      if (!(error instanceof VersionConflictError)) throw error;
    }
  }
  throw new VersionConflictError();
}

import type { Project, Result, Session } from "@ghost-narrator/core";
import { authorizeProject, err, ok } from "@ghost-narrator/core";
import { MEASURER_NOT_CONFIGURED, RATE_MAX, RATE_MIN, isRateAllowed } from "./cue-measure";
import type { BoothCueMeasurer } from "./cue-measure";
import { claimGeneration } from "./gate";
import { REMEASURE_MAX_CUES } from "./limits";
import { WRITES_PER_MINUTE } from "./transition";
import { publicProject, validateCast } from "./projects";
import type { BoothRepository, CueWrite } from "./repository/types";
import { VersionConflictError } from "./repository/types";

export interface SettingsDeps {
  repo: BoothRepository;
  measurer: BoothCueMeasurer;
  voiceIds: readonly string[];
  cap: number;
  now: Date;
}

export interface SettingsInput {
  voiceId?: string | undefined;
  speakingRate?: number | undefined;
  cast?: readonly string[] | undefined;
}

/**
 * `PATCH /api/projects/[id]`. A voice or rate change re-measures every cue before anything is saved
 * (REQ-STU-012, REQ-STU-018, A-12). A cast change alone does not re-measure. The voice must be in
 * POLLY_VOICE_IDS and the rate must be from 0.5 to 2.0. A re-measure is a paid call, so it passes
 * the daily cap first. If any measurement fails, nothing is written. A voice or rate change on a
 * project with more than REMEASURE_MAX_CUES cues is refused before the cap or any paid call.
 */
export async function patchProject(
  deps: SettingsDeps,
  session: Session,
  projectId: string,
  input: SettingsInput,
): Promise<Result<{ project: ReturnType<typeof publicProject> }>> {
  const { repo } = deps;
  const project = await repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  const current: Project = auth.value;

  const minute = deps.now.toISOString().slice(0, 16);
  if (!(await repo.claimCounter(`WRITE#${session.id}#${minute}`, WRITES_PER_MINUTE))) {
    return err("E_RATE_LIMITED", "Too many requests. Wait a minute.");
  }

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
  const changes: CueWrite[] = [];
  if (remeasure && cues.length > REMEASURE_MAX_CUES) {
    return err(
      "E_VALIDATION",
      `A voice or rate change re-measures at most ${REMEASURE_MAX_CUES} cues, and this project has ${cues.length}. Nothing was saved.`,
    );
  }
  if (remeasure && cues.length > 0) {
    if (!deps.measurer.configured) return err("E_POLLY", MEASURER_NOT_CONFIGURED);
    const gate = await claimGeneration({ repo, session, now: deps.now, cap: deps.cap });
    if (!gate.ok) return gate;
    const voiceId = next.voiceId ?? deps.voiceIds[0] ?? "";
    const rate = next.speakingRate ?? 1;
    for (const cue of cues) {
      const rendered = await deps.measurer.measureAndRender({
        projectId,
        cueId: cue.id,
        text: cue.text,
        voiceId,
        rate,
      });
      if (!rendered.ok) return rendered;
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
  }

  try {
    await repo.writeCues(projectId, changes);
  } catch (error) {
    if (error instanceof VersionConflictError) {
      return err(
        "E_VERSION_CONFLICT",
        "A cue changed while the voice was measured. Nothing was saved.",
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
      return err(
        "E_VERSION_CONFLICT",
        "The project changed while the settings were saved. Reload and try again.",
      );
    }
    throw error;
  }
  return ok({ project: publicProject(saved) });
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

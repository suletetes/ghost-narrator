import { randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Millis, Project } from "../../core/src/index";
import { err, ok, type Result } from "../../core/src/result";
import { buildMixArgs } from "./ffmpeg/mix";
import { runFfmpeg, type ProcessRunner } from "./ffmpeg/run";
import type { ObjectStore } from "./store";

/** One approved cue to mix: its window in the video and the key of its rendered audio. */
export interface MixPlanCue {
  cueId: string;
  startMs: Millis;
  endMs: Millis;
  audioKey: string;
}

/** The mix request from the Booth. `cues` holds approved cues only (REQ-EXP-006, A-11). */
export interface MixPlan {
  projectId: string;
  cues: MixPlanCue[];
}

export interface MixDeps {
  getProject(projectId: string): Promise<Project | null>;
  store: ObjectStore;
  /** Absolute local directory for the run's files. */
  workDir: string;
  /** Replaces the ffmpeg process in tests. Omitted in production. */
  runner?: ProcessRunner;
}

/** Where the mixed audio is written. The Booth presigns this key (apps/booth/lib/export.ts). */
export function mixKey(projectId: string): string {
  return `projects/${projectId}/exports/export.mix.m4a`;
}

/**
 * Mixes the approved cues into the original audio of the project and stores the result (REQ-EXP-006).
 * The source video and each cue audio are copied to `workDir`, ffmpeg runs once with an argument
 * array, and the output is uploaded. Every local file is removed afterwards. A missing cue audio
 * returns `E_AUDIO_UNAVAILABLE`, and a failed ffmpeg call returns `E_FFMPEG` with the stage name.
 */
export async function mixApprovedCues(
  deps: MixDeps,
  plan: MixPlan,
): Promise<Result<{ key: string }>> {
  const project = await deps.getProject(plan.projectId);
  if (!project) return err("E_NOT_FOUND", "Project not found.");

  const run = randomUUID();
  const sourcePath = join(deps.workDir, `mix-source-${run}`);
  const outPath = join(deps.workDir, `mix-${run}.m4a`);
  const cuePaths = plan.cues.map((_, i) => join(deps.workDir, `mix-cue-${run}-${i}.mp3`));
  try {
    try {
      await deps.store.download(project.videoKey, sourcePath);
    } catch {
      // A storage failure is not an ffmpeg failure. Keep the code of the operation that failed
      // (audit finding 8).
      return err("E_AUDIO_UNAVAILABLE", "The source video could not be read from storage.");
    }
    for (const [i, cue] of plan.cues.entries()) {
      const bytes = await deps.store.getBytes(cue.audioKey);
      if (bytes === null)
        return err("E_AUDIO_UNAVAILABLE", "The audio for a cue is not in storage.");
      await writeFile(cuePaths[i] as string, bytes);
    }

    const args = buildMixArgs({
      sourcePath,
      cues: plan.cues.map((c, i) => ({
        path: cuePaths[i] as string,
        startMs: c.startMs,
        endMs: c.endMs,
      })),
      outPath,
    });
    if (!args.ok) return args;
    const ran = await runFfmpeg({ binary: "ffmpeg", args: args.value, stage: "mix" }, deps.runner);
    if (!ran.ok) return ran;

    const key = mixKey(plan.projectId);
    try {
      await deps.store.upload(key, outPath, "audio/mp4");
    } catch {
      return err("E_AUDIO_UNAVAILABLE", "The mixed audio could not be stored.");
    }
    return ok({ key });
  } finally {
    await Promise.all([sourcePath, outPath, ...cuePaths].map((p) => rm(p, { force: true })));
  }
}

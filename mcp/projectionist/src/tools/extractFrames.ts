import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { localPathArg } from "@ghost-narrator/worker";
import { keyframeTimeMs } from "@ghost-narrator/core/src/shots";
import type { Millis, Result } from "@ghost-narrator/core";
import type { ToolContext } from "../context";
import { failure, success } from "../errors";
import { probeClip, runStage } from "../ffmpeg";
import { extractFramesInput } from "../schemas";
import { resolveTarget } from "../target";
import { planShots } from "./detectShots";

export type ExtractFramesInput = z.infer<typeof extractFramesInput>;

/** Output root, relative to the working directory. Each call writes into a `<hash>` folder under it. */
export const FRAME_ROOT = ".projectionist/out";

/** Scene threshold and merge window used to map shot ids (the detect_shots defaults). */
const SHOT_THRESHOLD = 0.25;
const SHOT_MERGE_WINDOW_MS = 1000;

/**
 * Folder name for one call: the SHA-256 of the input path and the sorted times, separated by a
 * newline and commas (N-20). The same clip and times always give the same folder.
 */
export function frameHash(inputPath: string, timesMs: readonly Millis[]): string {
  const sorted = [...timesMs].sort((a, b) => a - b).join(",");
  return createHash("sha256").update(inputPath).update("\n").update(sorted).digest("hex");
}

/**
 * ffmpeg arguments for one JPEG frame at `timeMs`, scaled to at most `maxWidth` pixels wide with
 * the height kept even. `-y` replaces a frame from an earlier call.
 */
export function frameJpegArgs(
  filePath: string,
  timeMs: Millis,
  outPath: string,
  maxWidth: number,
): string[] {
  return [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-ss",
    (timeMs / 1000).toFixed(3),
    "-i",
    localPathArg(filePath),
    "-frames:v",
    "1",
    "-vf",
    `scale=w='min(${maxWidth},iw)':h=-2`,
    "-q:v",
    "3",
    localPathArg(outPath),
  ];
}

export interface FrameRecord {
  timeMs: Millis;
  shotId?: string;
  path: string;
}

/** The `extract_frames` tool. Times are checked against the clip duration before any frame is written (AC-MCP-15). */
export async function runExtractFrames(
  input: ExtractFramesInput,
  context: ToolContext,
): Promise<CallToolResult> {
  const file = await resolveTarget(context.workdir, input, context.scratchDir);
  if (!file.ok) return failure(file.error.code, file.error.message);

  const plan = await resolveFrameTimes(context, file.value, input);
  if (!plan.ok) return failure(plan.error.code, plan.error.message);

  // Shot-id plans can contain the same keyframe more than once. Dedup before the write loop so
  // a time is not rendered twice with `-y` and reported twice in `frames` (BUG-045). The first
  // entry wins, so a time requested via shot id keeps that shot's id.
  const unique = [
    ...new Map(plan.value.map((entry): [Millis, FrameTime] => [entry.timeMs, entry])).values(),
  ];
  const timesMs = unique.map((entry) => entry.timeMs);
  const hash = frameHash(file.value, timesMs);
  const outDir = join(context.workdir, FRAME_ROOT, hash);
  try {
    await mkdir(outDir, { recursive: true });
  } catch {
    return failure("E_VALIDATION", "The output folder could not be created.");
  }

  const frames: FrameRecord[] = [];
  for (const entry of unique) {
    const name = `${entry.timeMs}.jpg`;
    const outPath = join(outDir, name);
    const written = await runStage(
      context,
      "ffmpeg",
      frameJpegArgs(file.value, entry.timeMs, outPath, input.maxWidth),
      "frames",
    );
    if (!written.ok) return failure(written.error.code, written.error.message);
    frames.push({
      timeMs: entry.timeMs,
      ...(entry.shotId === undefined ? {} : { shotId: entry.shotId }),
      path: `${FRAME_ROOT}/${hash}/${name}`,
    });
  }
  return success({ hash, frames });
}

interface FrameTime {
  timeMs: Millis;
  shotId?: string;
}

/**
 * Turns `times` or `shotIds` into frame times. A time at or after the duration is `E_VALIDATION`,
 * and the message names its index. A shot id that matches no shot is `E_NOT_FOUND`.
 */
async function resolveFrameTimes(
  context: ToolContext,
  file: string,
  input: ExtractFramesInput,
): Promise<Result<FrameTime[]>> {
  if (input.times !== undefined) {
    const probe = await probeClip(context, file);
    if (!probe.ok) return probe;
    const duration = probe.value.durationMs;
    for (const [index, timeMs] of input.times.entries()) {
      if (timeMs >= duration) {
        return {
          ok: false,
          error: {
            code: "E_VALIDATION",
            message: `times[${index}] is at or after the clip duration.`,
          },
        };
      }
    }
    return { ok: true, value: input.times.map((timeMs) => ({ timeMs })) };
  }

  const shotIds = input.shotIds ?? [];
  const plan = await planShots(context, file, SHOT_THRESHOLD, SHOT_MERGE_WINDOW_MS);
  if (!plan.ok) return plan;
  const frames: FrameTime[] = [];
  for (const [index, shotId] of shotIds.entries()) {
    const shot = plan.value.shots.find((candidate) => candidate.id === shotId);
    if (shot === undefined) {
      return {
        ok: false,
        error: { code: "E_NOT_FOUND", message: `shotIds[${index}] matches no shot.` },
      };
    }
    frames.push({ timeMs: keyframeTimeMs(shot), shotId });
  }
  return { ok: true, value: frames };
}

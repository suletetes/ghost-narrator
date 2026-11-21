import { createHash, randomUUID } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import { copyFile, lstat, mkdir, mkdtemp, readdir, rm, stat, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import type { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { localPathArg } from "@ghost-narrator/worker";
import { keyframeTimeMs } from "@ghost-narrator/core/src/shots";
import { err, ok, type Millis, type Result } from "@ghost-narrator/core";
import type { ToolContext } from "../context";
import { failure, success } from "../errors";
import { probeClip, runStage, validateFrameDimensions } from "../ffmpeg";
import { extractFramesInput, MAX_OUTPUT_BYTES } from "../schemas";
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
 * the height kept even. There is deliberately no `-y`: the output is staged at a unique path inside
 * the private scratch directory, so an existing file there is an error rather than something to
 * overwrite (audit #1).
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

/**
 * Creates `outDir` and refuses it when it, or any parent below `workdir`, is a symbolic link. The
 * check runs before any directory is created (so a planted link is not written through) and again
 * afterwards (so a swap during `mkdir` is caught) (audit #1).
 */
export async function prepareOutputDir(workdir: string, outDir: string): Promise<Result<void>> {
  const parts = relative(workdir, outDir)
    .split(sep)
    .filter((p) => p !== "" && p !== ".");
  const unsafe = err("E_VALIDATION", "The output folder is not a safe directory.");
  let cursor = workdir;
  for (const part of parts.slice(0, -1)) {
    cursor = join(cursor, part);
    let info;
    try {
      info = await lstat(cursor);
    } catch {
      break; // Not created yet; phase two checks it after mkdir.
    }
    if (info.isSymbolicLink() || !info.isDirectory()) return unsafe;
  }
  try {
    await mkdir(outDir, { recursive: true });
  } catch {
    return err("E_VALIDATION", "The output folder could not be created.");
  }
  cursor = workdir;
  for (const part of parts) {
    cursor = join(cursor, part);
    let info;
    try {
      info = await lstat(cursor);
    } catch {
      return unsafe;
    }
    if (info.isSymbolicLink() || !info.isDirectory()) return unsafe;
  }
  return ok(undefined);
}

/** Uses the call's private scratch directory, or owns a temporary one for a direct tool call. */
export async function ensureScratch(
  context: ToolContext,
): Promise<Result<{ dir: string; owned: boolean }>> {
  if (context.scratchDir !== undefined && context.scratchDir !== "") {
    return ok({ dir: context.scratchDir, owned: false });
  }
  try {
    return ok({ dir: await mkdtemp(join(tmpdir(), "gn-frame-out-")), owned: true });
  } catch {
    return err("E_INTERNAL", "A private output directory could not be created.");
  }
}

/** Releases only a scratch directory this tool created for a direct call. */
export async function releaseScratch(scratch: { dir: string; owned: boolean }): Promise<void> {
  if (scratch.owned) await rm(scratch.dir, { recursive: true, force: true }).catch(() => {});
}

/**
 * Renders one frame into the private scratch directory and copies it into `outDir/name` only after
 * re-checking the destination. ffmpeg never writes through a workdir path, and COPYFILE_EXCL refuses
 * to follow a symlink planted at the destination (audit #1).
 */
export async function writeFrame(
  context: ToolContext,
  file: string,
  timeMs: Millis,
  maxWidth: number,
  outDir: string,
  name: string,
  stage: string,
): Promise<Result<void>> {
  const scratch = context.scratchDir;
  if (scratch === undefined || scratch === "") {
    return err("E_INTERNAL", "The private output directory is unavailable.");
  }
  const staged = join(scratch, `${randomUUID()}.jpg`);
  const written = await runStage(
    context,
    "ffmpeg",
    frameJpegArgs(file, timeMs, staged, maxWidth),
    stage,
  );
  if (!written.ok) return written;
  let info;
  try {
    info = await lstat(staged);
  } catch {
    return err("E_FFMPEG", "The frame could not be written.");
  }
  if (info.isSymbolicLink() || !info.isFile()) {
    return err("E_FFMPEG", "The frame could not be written.");
  }
  const prepared = await prepareOutputDir(context.workdir, outDir);
  if (!prepared.ok) return prepared;
  const outPath = join(outDir, name);
  // Replace only a regular file from an earlier call. A symlink at the destination is refused, and
  // COPYFILE_EXCL means a symlink planted between the unlink and the copy is not followed either.
  try {
    const existing = await lstat(outPath);
    if (existing.isSymbolicLink() || !existing.isFile()) {
      return err("E_VALIDATION", "The output file is not a safe regular file.");
    }
    await unlink(outPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      return err("E_VALIDATION", "The output file could not be replaced.");
    }
  }
  try {
    await copyFile(staged, outPath, fsConstants.COPYFILE_EXCL);
  } catch {
    return err("E_VALIDATION", "The output file could not be created.");
  }
  return ok(undefined);
}

/**
 * Keeps the frame output root bounded: when the total byte count passes `maxBytes`, the oldest
 * per-call folders are removed first (audit #6). Symlinked folders are ignored, never removed.
 */
export async function evictOldOutputs(
  workdir: string,
  maxBytes: number = MAX_OUTPUT_BYTES,
): Promise<void> {
  const root = join(workdir, FRAME_ROOT);
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return;
  }
  const measured: { path: string; bytes: number; mtimeMs: number }[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dirPath = join(root, entry.name);
    let files;
    try {
      files = await readdir(dirPath, { withFileTypes: true });
    } catch {
      continue;
    }
    let bytes = 0;
    let mtimeMs = 0;
    for (const file of files) {
      if (!file.isFile()) continue;
      try {
        const info = await stat(join(dirPath, file.name));
        bytes += info.size;
        if (info.mtimeMs > mtimeMs) mtimeMs = info.mtimeMs;
      } catch {
        // A file replaced mid-measurement is simply not counted.
      }
    }
    measured.push({ path: dirPath, bytes, mtimeMs });
  }
  let total = measured.reduce((sum, entry) => sum + entry.bytes, 0);
  if (total <= maxBytes) return;
  measured.sort((a, b) => a.mtimeMs - b.mtimeMs);
  for (const entry of measured) {
    if (total <= maxBytes) break;
    await rm(entry.path, { recursive: true, force: true }).catch(() => {});
    total -= entry.bytes;
  }
}

/** The `extract_frames` tool. Times are checked against the clip duration before any frame is written (AC-MCP-15). */
export async function runExtractFrames(
  input: ExtractFramesInput,
  context: ToolContext,
): Promise<CallToolResult> {
  const file = await resolveTarget(context.workdir, input, context.scratchDir);
  if (!file.ok) return failure(file.error.code, file.error.message);

  // ffprobe output comes from an untrusted file. Reject extreme source dimensions and computed
  // output pixels before ffmpeg renders anything (audit #7).
  const probe = await probeClip(context, file.value);
  if (!probe.ok) return failure(probe.error.code, probe.error.message);
  const sized = validateFrameDimensions(probe.value, input.maxWidth);
  if (!sized.ok) return failure(sized.error.code, sized.error.message);

  const plan = await resolveFrameTimes(context, file.value, input, probe.value.durationMs);
  if (!plan.ok) return failure(plan.error.code, plan.error.message);

  // Shot-id plans can contain the same keyframe more than once. Dedup before the write loop so
  // a time is not rendered twice and reported twice in `frames` (BUG-045). The first entry wins,
  // so a time requested via shot id keeps that shot's id.
  const unique = [
    ...new Map(plan.value.map((entry): [Millis, FrameTime] => [entry.timeMs, entry])).values(),
  ];
  const timesMs = unique.map((entry) => entry.timeMs);
  const hash = frameHash(file.value, timesMs);
  const outDir = join(context.workdir, FRAME_ROOT, hash);
  const prepared = await prepareOutputDir(context.workdir, outDir);
  if (!prepared.ok) return failure(prepared.error.code, prepared.error.message);
  const scratch = await ensureScratch(context);
  if (!scratch.ok) return failure(scratch.error.code, scratch.error.message);
  const active: ToolContext = { ...context, scratchDir: scratch.value.dir };
  try {
    const frames: FrameRecord[] = [];
    for (const entry of unique) {
      if (context.signal?.aborted) return failure("E_FFMPEG", "The tool call timed out.");
      const name = `${entry.timeMs}.jpg`;
      const written = await writeFrame(
        active,
        file.value,
        entry.timeMs,
        input.maxWidth,
        outDir,
        name,
        "frames",
      );
      if (!written.ok) return failure(written.error.code, written.error.message);
      frames.push({
        timeMs: entry.timeMs,
        ...(entry.shotId === undefined ? {} : { shotId: entry.shotId }),
        path: `${FRAME_ROOT}/${hash}/${name}`,
      });
    }
    await evictOldOutputs(context.workdir);
    return success({ hash, frames });
  } finally {
    await releaseScratch(scratch.value);
  }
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
  durationMs: Millis,
): Promise<Result<FrameTime[]>> {
  if (input.times !== undefined) {
    for (const [index, timeMs] of input.times.entries()) {
      if (timeMs >= durationMs) {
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

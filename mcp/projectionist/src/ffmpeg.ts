import {
  ffprobeArgs,
  parseProbe,
  runFfmpeg,
  type ProbeResult,
  type ProcessOutput,
  type ProcessRunner,
} from "@ghost-narrator/worker";
import { err, ok, type Result } from "@ghost-narrator/core";
import type { ToolContext } from "./context";
import { MAX_FRAME_PIXELS, MAX_PROBE_DIMENSION } from "./schemas";

/**
 * Runs one ffmpeg or ffprobe stage with the tool timeout and one retry (AC-MCP-12). Each attempt
 * checks the call's abort signal first, so the retry does not start once the time limit has passed.
 */
export function runStage(
  context: ToolContext,
  binary: "ffmpeg" | "ffprobe",
  args: readonly string[],
  stage: string,
): Promise<Result<ProcessOutput>> {
  if (context.signal?.aborted) {
    return Promise.resolve(err("E_FFMPEG", `${stage} was not run: the tool call timed out.`));
  }
  // Forward the call's signal to the runner (and on to execFile). A timeout now kills the child
  // already in flight, not just the next stage, so an orphan process cannot outlive the tool call
  // (BUG-036). The guard still avoids starting a new process once the deadline has passed.
  const guarded: ProcessRunner = (file, runArgs, timeoutMs, childSignal) =>
    context.signal?.aborted
      ? Promise.reject(new Error("the tool call timed out"))
      : context.runner(file, runArgs, timeoutMs, childSignal ?? context.signal);
  return runFfmpeg({ binary, args, stage }, guarded, context.toolTimeoutMs, context.signal);
}

/** Reads duration, audio presence and stream facts of a clip with ffprobe. */
export async function probeClip(context: ToolContext, file: string): Promise<Result<ProbeResult>> {
  const out = await runStage(context, "ffprobe", ffprobeArgs(file), "probe");
  if (!out.ok) return out;
  return parseProbe(out.value.stdout);
}

/**
 * Checks both the probed source dimensions and the frame that would actually be rendered at
 * `maxWidth` before ffmpeg is asked to decode anything (audit 2026-11-21). The ffprobe JSON comes
 * from an untrusted file, so an extreme width/height must not reach the scaling filter.
 */
export function validateFrameDimensions(probe: ProbeResult, maxWidth: number): Result<void> {
  const { width, height } = probe;
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    width > MAX_PROBE_DIMENSION ||
    height > MAX_PROBE_DIMENSION
  ) {
    return err("E_VALIDATION", "The video dimensions are out of range.");
  }
  // Mirror the `scale=w='min(maxWidth,iw)':h=-2` filter: keep the aspect ratio and make the height
  // even, then check the resulting pixel count against a hard ceiling.
  const outWidth = Math.min(maxWidth, width);
  const outHeight = Math.max(2, Math.round((height * outWidth) / width / 2) * 2);
  if (
    !Number.isFinite(outWidth) ||
    !Number.isFinite(outHeight) ||
    outWidth * outHeight > MAX_FRAME_PIXELS
  ) {
    return err("E_VALIDATION", "The frame dimensions are out of range.");
  }
  return ok(undefined);
}

import {
  ffprobeArgs,
  parseProbe,
  runFfmpeg,
  type ProbeResult,
  type ProcessOutput,
  type ProcessRunner,
} from "@ghost-narrator/worker";
import { err, type Result } from "@ghost-narrator/core";
import type { ToolContext } from "./context";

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
  const guarded: ProcessRunner = (file, runArgs, timeoutMs) =>
    context.signal?.aborted
      ? Promise.reject(new Error("the tool call timed out"))
      : context.runner(file, runArgs, timeoutMs);
  return runFfmpeg({ binary, args, stage }, guarded, context.toolTimeoutMs);
}

/** Reads duration, audio presence and stream facts of a clip with ffprobe. */
export async function probeClip(context: ToolContext, file: string): Promise<Result<ProbeResult>> {
  const out = await runStage(context, "ffprobe", ffprobeArgs(file), "probe");
  if (!out.ok) return out;
  return parseProbe(out.value.stdout);
}

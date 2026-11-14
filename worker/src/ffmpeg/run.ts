import { execFile, spawnSync } from "node:child_process";
import { isAbsolute } from "node:path";
import { err, ok, type Result } from "../../../core/src/result";

/** Timeout for one ffmpeg or ffprobe call (umbrella design 10.1). */
export const FFMPEG_TIMEOUT_MS = 120_000;

/** One call plus one retry for a failed or timed out call (umbrella design 10.1). */
const ATTEMPTS = 2;

/** Largest stdout or stderr kept from one call. Scene and luma logs are the big ones. */
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

export interface ProcessOutput {
  stdout: string;
  stderr: string;
}

/** Runs one program with an argument array. Rejects on a non-zero exit or on timeout. */
export type ProcessRunner = (
  file: string,
  args: readonly string[],
  timeoutMs: number,
) => Promise<ProcessOutput>;

/** The real runner. `execFile` never starts a shell, so arguments are never interpreted (REQ-SEC-009). */
export const runProcess: ProcessRunner = (file, args, timeoutMs) =>
  new Promise((resolve, reject) => {
    execFile(
      file,
      [...args],
      { timeout: timeoutMs, maxBuffer: MAX_OUTPUT_BYTES, windowsHide: true },
      (error, stdout, stderr) => {
        if (error) reject(error);
        else resolve({ stdout, stderr });
      },
    );
  });

export type FfmpegBinary = "ffmpeg" | "ffprobe";

export interface FfmpegCall {
  binary: FfmpegBinary;
  args: readonly string[];
  /** Stage name, written into the error message (REQ-SHT-006). */
  stage: string;
}

/**
 * Runs one ffmpeg or ffprobe call. A failure or timeout is retried once, then returns `E_FFMPEG`
 * with the stage name. The message carries no stderr, arguments or paths.
 */
export async function runFfmpeg(
  call: FfmpegCall,
  runner: ProcessRunner = runProcess,
  timeoutMs: number = FFMPEG_TIMEOUT_MS,
): Promise<Result<ProcessOutput>> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return ok(await runner(call.binary, call.args, timeoutMs));
    } catch {
      // Fall through to the next attempt. The last failure is reported below.
    }
  }
  return err("E_FFMPEG", `${call.stage} failed: ${call.binary} exited with an error or timed out.`);
}

/** Argument for a local input file. Only absolute paths are accepted, so no value starts with "-". */
export function localPathArg(filePath: string): string {
  if (!isAbsolute(filePath) || filePath.includes("\0")) {
    throw new RangeError("ffmpeg input must be an absolute local path.");
  }
  return filePath;
}

/** Converts seconds from ffmpeg output to integer milliseconds. */
export function secondsToMs(seconds: number): number {
  return Math.round(seconds * 1000);
}

/** Longest wait for `-version`. A program that does not answer in time counts as missing. */
export const PROBE_TIMEOUT_MS = 10_000;

/** True when the named binary runs and exits 0 on `-version` within the probe timeout. */
export function binaryAvailable(
  binary: FfmpegBinary,
  timeoutMs: number = PROBE_TIMEOUT_MS,
): boolean {
  const result = spawnSync(binary, ["-version"], { stdio: "ignore", timeout: timeoutMs });
  return result.status === 0;
}

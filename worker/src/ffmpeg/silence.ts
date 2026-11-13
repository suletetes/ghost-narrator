import type { Millis } from "../../../core/src/index";
import { complement, type Interval } from "../../../core/src/intervals";
import { localPathArg, secondsToMs } from "./run";

/** Noise floor for silence, in dB (Assumption A-05). */
export const SILENCE_NOISE_DB = -30;

/** Shortest silence that is logged, in milliseconds (Assumption A-05). */
export const SILENCE_MIN_MS = 500;

/** ffmpeg arguments for `silencedetect` on the audio stream only. */
export function silencedetectArgs(
  filePath: string,
  noiseDb: number = SILENCE_NOISE_DB,
  minSilenceMs: number = SILENCE_MIN_MS,
): string[] {
  if (!Number.isFinite(noiseDb) || noiseDb > 0) {
    throw new RangeError("noiseDb must be a finite level at or below 0 dB.");
  }
  if (!Number.isInteger(minSilenceMs) || minSilenceMs < 1) {
    throw new RangeError("minSilenceMs must be a positive integer number of milliseconds.");
  }
  return [
    "-hide_banner",
    "-nostdin",
    "-i",
    localPathArg(filePath),
    "-vn",
    "-af",
    `silencedetect=noise=${noiseDb}dB:d=${(minSilenceMs / 1000).toFixed(3)}`,
    "-f",
    "null",
    "-",
  ];
}

/**
 * Silence spans from `silencedetect` log lines, in order. A start with no matching end runs to the
 * end of the clip. Spans of any length are kept (SA-011).
 */
export function parseSilenceSpans(stderr: string, durationMs: Millis): Interval[] {
  const spans: Interval[] = [];
  let open: Millis | null = null;
  for (const match of stderr.matchAll(/silence_(start|end): (-?\d+(?:\.\d+)?)/g)) {
    const at = Math.max(0, secondsToMs(Number(match[2])));
    if (match[1] === "start") {
      open = at;
    } else if (open !== null) {
      if (at > open) spans.push({ start: open, end: at });
      open = null;
    }
  }
  if (open !== null && durationMs > open) spans.push({ start: open, end: durationMs });
  return spans;
}

/**
 * Speech spans are the parts of `[0, durationMs)` that no silence span covers (REQ-SPC-001). The
 * result keeps spans of any length.
 */
export function speechSpansFromSilence(
  silences: readonly Interval[],
  durationMs: Millis,
): Interval[] {
  return complement(durationMs, silences);
}

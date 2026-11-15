import type { Millis } from "../../../core/src/index";
import type { Interval } from "../../../core/src/intervals";
import { localPathArg, secondsToMs } from "./run";

/** Pixel is black when its luma is at or below this value on a 0 to 1 scale (Assumption A-04). */
export const BLACK_PIXEL_THRESHOLD = 0.1;

/** Interval between luma samples inside a black span (Assumption A-04). */
export const LUMA_SAMPLE_MS = 500;

/** Mean luma of a sampled frame at or below which the frame counts as dark (Assumption A-04). */
export const LUMA_THRESHOLD = 0.1;

function assertWholeMs(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a positive integer number of milliseconds.`);
  }
}

/** ffmpeg arguments for `blackdetect`. The minimum length is given in seconds (N-10). */
export function blackdetectArgs(filePath: string, blackMinMs: number): string[] {
  assertWholeMs(blackMinMs, "blackMinMs");
  const seconds = (blackMinMs / 1000).toFixed(3);
  return [
    "-hide_banner",
    "-nostdin",
    "-i",
    localPathArg(filePath),
    "-an",
    "-vf",
    `blackdetect=d=${seconds}:pix_th=${BLACK_PIXEL_THRESHOLD.toFixed(2)}`,
    "-f",
    "null",
    "-",
  ];
}

/**
 * Black spans from `blackdetect` log lines. A span with no end in the log runs to the end of the
 * clip. Spans are half-open intervals in milliseconds.
 */
export function parseBlackSpans(stderr: string, durationMs: Millis): Interval[] {
  const spans: Interval[] = [];
  const pattern = /black_start:(\d+(?:\.\d+)?)(?:\s+black_end:(\d+(?:\.\d+)?))?/g;
  for (const match of stderr.matchAll(pattern)) {
    const start = secondsToMs(Number(match[1]));
    const end = match[2] === undefined ? durationMs : secondsToMs(Number(match[2]));
    if (end > start) spans.push({ start, end });
  }
  return spans;
}

/** ffmpeg arguments that sample the clip every LUMA_SAMPLE_MS and log the mean luma of each frame. */
export function lumaArgs(filePath: string): string[] {
  const rate = `1000/${LUMA_SAMPLE_MS}`;
  return [
    "-hide_banner",
    "-nostdin",
    "-i",
    localPathArg(filePath),
    "-an",
    "-vf",
    // format=yuv420p makes the luma range 8 bit, so YAVG divided by 255 is on the 0 to 1 scale.
    `fps=${rate},format=yuv420p,signalstats,metadata=mode=print`,
    "-f",
    "null",
    "-",
  ];
}

export interface LumaSample {
  ptsMs: Millis;
  /** Mean luma on a 0 to 1 scale. */
  luma: number;
}

/** Pairs each `pts_time` frame line with the `YAVG` value that follows it in the metadata log. */
export function parseLumaSamples(stderr: string): LumaSample[] {
  const samples: LumaSample[] = [];
  let pendingMs: Millis | null = null;
  for (const line of stderr.split(/\r?\n/)) {
    if (line.includes("frame:")) {
      const time = /pts_time:(\d+(?:\.\d+)?)/.exec(line);
      pendingMs = time ? secondsToMs(Number(time[1])) : null;
      continue;
    }
    const yavg = /lavfi\.signalstats\.YAVG=(\d+(?:\.\d+)?)/.exec(line);
    if (yavg && pendingMs !== null) {
      samples.push({ ptsMs: pendingMs, luma: Number(yavg[1]) / 255 });
      pendingMs = null;
    }
  }
  return samples;
}

/**
 * Title-card candidates: black spans of at least `blackMinMs` in which at least one sample exists
 * and every sample inside the span has luma at or below the threshold. One bright sample rejects
 * the span (REQ-TIT-001).
 */
export function titleCardCandidates(
  blackSpans: readonly Interval[],
  samples: readonly LumaSample[],
  blackMinMs: number,
  threshold: number = LUMA_THRESHOLD,
): Interval[] {
  return blackSpans.filter((span) => {
    if (span.end - span.start < blackMinMs) return false;
    const inside = samples.filter((s) => s.ptsMs >= span.start && s.ptsMs < span.end);
    return inside.length > 0 && inside.every((s) => s.luma <= threshold);
  });
}

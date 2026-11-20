/** Pure timeline logic. Times are integer milliseconds. No React imports, so it runs in any test. */

export type Lane = "speech" | "read-aloud" | "cues" | "pauses";

export const LANE_ORDER: readonly Lane[] = ["speech", "read-aloud", "cues", "pauses"];

export const LANE_LABELS: Record<Lane, string> = {
  speech: "Speech",
  "read-aloud": "Read-aloud blocks",
  cues: "Cues",
  pauses: "Pauses",
};

/** Each lane has its own pattern, so a block is never told apart by colour alone (REQ-A11Y-003). */
export const LANE_PATTERN: Record<Lane, string> = {
  speech: "solid",
  "read-aloud": "hatched",
  cues: "dotted",
  pauses: "striped",
};

export interface TimelineBlock {
  id: string;
  lane: Lane;
  start: number;
  end: number;
  /** Text shown on the block and in the text list, for example "Cue 3, approved". */
  label: string;
}

export interface FrameRate {
  numerator: number;
  denominator: number;
}

/** Common NTSC drop-frame rates. Frame numbers at these rates are approximate (SA-039). */
const DROP_FRAME_RATES: ReadonlyArray<[number, number]> = [
  [30000, 1001],
  [60000, 1001],
];

export function isValidRate(rate: FrameRate | undefined): rate is FrameRate {
  return (
    rate !== undefined &&
    Number.isInteger(rate.numerator) &&
    Number.isInteger(rate.denominator) &&
    rate.numerator > 0 &&
    rate.denominator > 0
  );
}

export function isApproximateRate(rate: FrameRate): boolean {
  return DROP_FRAME_RATES.some(([n, d]) => n === rate.numerator && d === rate.denominator);
}

/** REQ-STU-021: frame = floor(ms x numerator / (denominator x 1000)). */
export function frameAt(ms: number, rate: FrameRate): number {
  return Math.floor((ms * rate.numerator) / (rate.denominator * 1000));
}

/** The first millisecond of a frame. Rounds up, so `frameAt(msOfFrame(f))` is `f`. */
export function msOfFrame(frame: number, rate: FrameRate): number {
  return Math.ceil((frame * 1000 * rate.denominator) / rate.numerator);
}

/** `m:ss.mmm`. Used in labels, never as a duration of record. */
export function formatMs(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const minutes = Math.floor(total / 60_000);
  const seconds = Math.floor((total % 60_000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

/** Frame text for the playhead. Says so when the rate is a drop-frame rate (SA-039). */
export function formatFrame(frame: number, rate: FrameRate): string {
  const base = `Frame ${frame}`;
  return isApproximateRate(rate) ? `${base} (approximate, drop-frame rate)` : base;
}

/** Blocks sorted by start time, then by lane order, then by id. Keyboard order follows this. */
export function orderBlocks(blocks: readonly TimelineBlock[]): TimelineBlock[] {
  return [...blocks].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const lane = LANE_ORDER.indexOf(a.lane) - LANE_ORDER.indexOf(b.lane);
    if (lane !== 0) return lane;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Index after moving by `delta` (+1 or -1) inside a list of `count` items. Stops at the ends. */
export function stepIndex(count: number, current: number, delta: 1 | -1): number {
  if (count === 0) return -1;
  const next = current + delta;
  return Math.min(count - 1, Math.max(0, next));
}

/**
 * Moves the playhead by `frames` frames (negative for back), clamped to the clip. There is no
 * `shift` parameter: callers that want a Shift-arrow second step pass `framesPerSecond(rate)` frames
 * (see Timeline.onKeyDown), so the frame step and the second step share this one boundary.
 */
export function movePlayhead(
  frame: number,
  frames: number,
  rate: FrameRate,
  durationMs: number,
): number {
  const last = frameAt(Math.max(0, durationMs - 1), rate);
  return Math.min(last, Math.max(0, frame + frames));
}

/** Frames in one second at this rate, for Shift with Left or Right. */
export function framesPerSecond(rate: FrameRate): number {
  return Math.round(rate.numerator / rate.denominator);
}

/** The next shot start after (or before) the playhead, or null when there is none. */
export function nextShotStart(
  shotStarts: readonly number[],
  playheadMs: number,
  direction: 1 | -1,
): number | null {
  const sorted = [...shotStarts].sort((a, b) => a - b);
  if (direction === 1) return sorted.find((s) => s > playheadMs) ?? null;
  const earlier = sorted.filter((s) => s < playheadMs);
  return earlier.length > 0 ? (earlier[earlier.length - 1] ?? null) : null;
}

/** Position of a time on the axis as a percentage, clamped to 0 to 100. */
export function percentOf(ms: number, durationMs: number): number {
  if (durationMs <= 0) return 0;
  return Math.min(100, Math.max(0, (ms / durationMs) * 100));
}

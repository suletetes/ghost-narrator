import type { Millis } from "./index";

/** Half-open interval `[start, end)` in integer milliseconds. */
export interface Interval {
  start: Millis;
  end: Millis;
}

/** Touching intervals do not overlap. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Sort by start and merge intervals that overlap or touch. Does not change the input. */
export function mergeIntervals(intervals: readonly Interval[]): Interval[] {
  const sorted = intervals
    .map((i) => ({ start: i.start, end: i.end }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) {
      last.end = Math.max(last.end, i.end);
    } else {
      out.push(i);
    }
  }
  return out;
}

/** The parts of `[0, durationMs)` not covered by `blocks`. */
export function complement(durationMs: Millis, blocks: readonly Interval[]): Interval[] {
  const out: Interval[] = [];
  let cursor = 0;
  for (const b of mergeIntervals(blocks)) {
    if (b.start > cursor) out.push({ start: cursor, end: Math.min(b.start, durationMs) });
    cursor = Math.max(cursor, b.end);
    if (cursor >= durationMs) break;
  }
  if (cursor < durationMs) out.push({ start: cursor, end: durationMs });
  return out.filter((i) => i.start < i.end);
}

/** True when `[start, end)` lies inside `gap` with at least `margin` clear on both sides. */
export function containsWithMargin(
  gap: Interval,
  start: Millis,
  end: Millis,
  margin: Millis,
): boolean {
  return gap.start + margin <= start && end <= gap.end - margin;
}

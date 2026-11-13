import type { Millis, Shot } from "./index";

/**
 * Merge clusters of cuts into their first cut. A cluster is a run of cuts where each cut is closer
 * than `windowMs` to the cut before it, so a chain of close cuts forms one cluster (REQ-SHT-002).
 */
export function mergeCuts(cutsMs: readonly Millis[], windowMs: Millis): Millis[] {
  const sorted = [...cutsMs].sort((a, b) => a - b);
  const kept: Millis[] = [];
  let previous: Millis | undefined;
  for (const cut of sorted) {
    if (previous === undefined || cut - previous >= windowMs) kept.push(cut);
    previous = cut;
  }
  return kept;
}

/**
 * Split `[0, durationMs)` into shots at each cut. Cuts at 0 or at or after the duration do not split
 * the clip. With no cuts the result is one shot. Shots have no gap and no overlap (REQ-SHT-003).
 */
export function buildShots(cutsMs: readonly Millis[], durationMs: Millis): Shot[] {
  const boundaries = [...new Set(cutsMs.filter((c) => c > 0 && c < durationMs))].sort(
    (a, b) => a - b,
  );
  const starts = [0, ...boundaries];
  return starts.map((start, i) => {
    const end = i + 1 < starts.length ? (starts[i + 1] as Millis) : durationMs;
    return { id: `shot-${i + 1}`, start, end, keyframeKeys: [] };
  });
}

/** The keyframe time is the midpoint of the shot, kept inside `[start, end)` (SA-010). */
export function keyframeTimeMs(shot: Shot): Millis {
  const mid = Math.floor((shot.start + shot.end) / 2);
  return Math.min(Math.max(mid, shot.start), shot.end - 1);
}

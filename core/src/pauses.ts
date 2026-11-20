import type { Cue, Millis, Pause, PlacedCue, ReadAloud, SpeechSpan, UnplacedReason } from "./index";
import type { SchedulerConfig } from "./config";
import { mergeIntervals } from "./intervals";
import type { Interval } from "./intervals";

export interface PauseInput {
  durationMs: Millis;
  speech: readonly SpeechSpan[];
  readAloud: readonly ReadAloud[];
  config: SchedulerConfig;
}

export interface PauseResult {
  pauses: Pause[];
  unplaced: { cueId: string; reason: UnplacedReason }[];
}

/**
 * A pause window starting at `t` is free when the whole `[t, t+duration)` lies in no speech or
 * read-aloud block, clears every placed cue together with that cue's margin on both sides, and does
 * not overlap a previously placed pause (AC-SCH-6, REQ-SCH-020, F21, BUG-001). Checking only the
 * start instant would let an extended description cut into a cue or speech that begins just after
 * the pause starts.
 */
function isFree(
  t: Millis,
  duration: Millis,
  blocks: readonly Interval[],
  placed: readonly PlacedCue[],
  priorPauses: readonly Pause[],
  margin: Millis,
): boolean {
  const windowEnd = t + duration;
  return (
    blocks.every((b) => b.end <= t || windowEnd <= b.start) &&
    // BUG-001: the whole window, not just its start, must clear every placed cue (with margin).
    placed.every((p) => windowEnd <= p.start - margin || t >= p.end + margin) &&
    // Extended descriptions must not overlap each other either.
    priorPauses.every((p) => windowEnd <= p.at || t >= p.at + p.duration)
  );
}

/**
 * The start of the free window nearest the anchor within tolerance, or null. At equal distance the
 * earlier point wins (REQ-SCH-021). The whole window must fit inside the clip, so a start too near
 * the end is never used.
 */
function nearestFreePoint(
  anchor: Millis,
  tolerance: Millis,
  durationMs: Millis,
  duration: Millis,
  free: (t: Millis) => boolean,
): Millis | null {
  const lastStart = durationMs - duration;
  // BUG-002: make the search bound explicit. Past both clip edges no later radius can help, so a
  // very large tolerance cannot turn this into a multi-billion-step loop.
  const maxD = Math.min(tolerance, Math.max(anchor, lastStart - anchor));
  for (let d = 0; d <= maxD; d++) {
    const candidates = d === 0 ? [anchor] : [anchor - d, anchor + d];
    for (const t of candidates) {
      if (t >= 0 && t <= lastStart && free(t)) return t;
    }
  }
  return null;
}

/**
 * Place the extended cues as pauses (REQ-SCH-008, REQ-SCH-009, REQ-SCH-017, REQ-SCH-018). `cues` must
 * be in shot order, because the budget is spent in that order. Failures are checked in this order
 * (N-14): `pause-max`, then `pause-budget`, then `outside-tolerance`. A pause that fails does not use
 * budget. Pure: the inputs are not changed.
 */
export function placePauses(
  input: PauseInput,
  placed: readonly PlacedCue[],
  cues: readonly Cue[],
): PauseResult {
  const { durationMs, speech, readAloud, config } = input;
  const blocks = mergeIntervals([...speech, ...readAloud]);
  const pauses: Pause[] = [];
  const unplaced: PauseResult["unplaced"] = [];
  let total = 0;
  for (const cue of cues) {
    if (cue.status !== "extended") continue;
    // BUG-003: an extended title-card cue is placed at its read-aloud block by the scheduler, so it
    // must not also be scheduled as a generic pause.
    if (cue.source === "title-card") continue;
    const duration = cue.duration as Millis;
    if (duration > config.pauseMaxMs) {
      unplaced.push({ cueId: cue.id, reason: "pause-max" });
      continue;
    }
    if (total + duration > config.pauseBudgetMs) {
      unplaced.push({ cueId: cue.id, reason: "pause-budget" });
      continue;
    }
    const at = nearestFreePoint(cue.anchor, config.toleranceMs, durationMs, duration, (t) =>
      isFree(t, duration, blocks, placed, pauses, config.marginMs),
    );
    if (at === null) {
      unplaced.push({ cueId: cue.id, reason: "outside-tolerance" });
      continue;
    }
    total += duration;
    pauses.push({ cueId: cue.id, at, duration });
  }
  return { pauses, unplaced };
}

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
 * read-aloud block, and its start is outside every placed cue together with that cue's margin on
 * both sides (AC-SCH-6, REQ-SCH-020, F21). Checking only the start instant would let an extended
 * description cut into speech that begins just after the pause starts.
 */
function isFree(
  t: Millis,
  duration: Millis,
  blocks: readonly Interval[],
  placed: readonly PlacedCue[],
  margin: Millis,
): boolean {
  const windowEnd = t + duration;
  return (
    blocks.every((b) => b.end <= t || windowEnd <= b.start) &&
    placed.every((p) => t < p.start - margin || t > p.end + margin)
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
  // Once anchor - d is below 0 and anchor + d is past the last valid start, no later d can help.
  for (let d = 0; d <= tolerance && (anchor - d >= 0 || anchor + d <= lastStart); d++) {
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
      isFree(t, duration, blocks, placed, config.marginMs),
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

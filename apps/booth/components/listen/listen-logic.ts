import type { PlayableCue } from "../player/player-logic";

/** The cue that starts soonest after `timeMs`, or null when none starts later (REQ-STU-016). */
export function nextCue(cues: readonly PlayableCue[], timeMs: number): PlayableCue | null {
  let found: PlayableCue | null = null;
  for (const cue of cues) {
    if (cue.start > timeMs && (found === null || cue.start < found.start)) found = cue;
  }
  return found;
}

/** The cue that started most recently before `timeMs`, or null when none started earlier (REQ-STU-016). */
export function previousCue(cues: readonly PlayableCue[], timeMs: number): PlayableCue | null {
  let found: PlayableCue | null = null;
  for (const cue of cues) {
    if (cue.start < timeMs && (found === null || cue.start > found.start)) found = cue;
  }
  return found;
}

import { placementFor } from "./review";
import type { ReviewState } from "./review";

export interface ListenCue {
  id: string;
  text: string;
  status: "approved" | "extended";
  /** When the cue starts speaking, in ms. */
  startMs: number;
  /** For an extended cue, how long playback holds. Otherwise 0. */
  pauseMs: number;
}

/**
 * The cues Listen mode plays: approved or extended, and actually placed or paused by the
 * core scheduler. Draft, rejected and unplaced cues are never played.
 */
export function listenCues(state: ReviewState): ListenCue[] {
  const out: ListenCue[] = [];
  for (const c of state.cues) {
    if (c.status !== "approved" && c.status !== "extended") continue;
    const p = placementFor(state, c.id);
    if (p.kind === "placed") {
      out.push({ id: c.id, text: c.text, status: c.status, startMs: p.start, pauseMs: 0 });
    } else if (p.kind === "paused") {
      out.push({ id: c.id, text: c.text, status: c.status, startMs: p.at, pauseMs: p.duration });
    }
  }
  return out.sort((a, b) => a.startMs - b.startMs);
}

/** Cues whose start falls after `fromMs` and at or before `toMs`. These are the ones to speak. */
export function cuesStartingBetween(cues: ListenCue[], fromMs: number, toMs: number): ListenCue[] {
  return cues.filter((c) => c.startMs > fromMs && c.startMs <= toMs);
}

/** The latest cue that has started by `timeMs`, or null before the first. */
export function currentCue(cues: ListenCue[], timeMs: number): ListenCue | null {
  let found: ListenCue | null = null;
  for (const c of cues) if (c.startMs <= timeMs) found = c;
  return found;
}

export function clampTime(ms: number, durationMs: number): number {
  return Math.min(Math.max(ms, 0), durationMs);
}

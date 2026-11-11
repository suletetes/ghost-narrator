/**
 * Core domain types for Ghost Narrator. Times are in milliseconds unless noted.
 * This file defines shapes only. The scheduler, WebVTT codec and cue lifecycle
 * are Planned (see core/README.md).
 */

/** Milliseconds from the start of the video. */
export type Millis = number;

export type GapKind = "silence" | "no-speech" | "pause";

/** A span of time where a description may be placed. */
export interface Gap {
  start: Millis;
  end: Millis;
  kind: GapKind;
}

/** A title card or on-screen text block that must be read aloud, so it blocks description. */
export interface ReadAloud {
  id: string;
  text: string;
  start: Millis;
  end: Millis;
}

/** A detected speech span. The scheduler never places a cue on top of it. */
export interface SpeechSpan {
  start: Millis;
  end: Millis;
}

export type CueStatus = "draft" | "approved" | "rejected" | "extended";

export interface Cue {
  id: string;
  shotId: string;
  text: string;
  /** Preferred start time for this cue. */
  anchor: Millis;
  /** Measured spoken length (from Polly speech marks or rendered audio), not an estimate. */
  duration: Millis;
  status: CueStatus;
  /** Drafter confidence in [0, 1]. */
  confidence: number;
}

export interface PlacedCue {
  cueId: string;
  start: Millis;
  end: Millis;
}

/** A labeled pause where the video stops so an extended description can play (WCAG 1.2.7). */
export interface Pause {
  cueId: string;
  at: Millis;
  duration: Millis;
}

export interface Schedule {
  placed: PlacedCue[];
  /** Approved cues that did not fit and need a human decision. */
  unplaced: string[];
  pauses: Pause[];
}

export interface Shot {
  id: string;
  start: Millis;
  end: Millis;
  keyframeKeys: string[];
}

export type ProjectState = "created" | "analyzed" | "drafted" | "in-review" | "exported";

export interface Project {
  id: string;
  title: string;
  videoKey: string;
  durationMs: Millis;
  state: ProjectState;
  createdAt: string;
}

export type DecisionAction = "approve" | "reject" | "edit" | "extend";

/** One human decision on one cue. Every approval is recorded. */
export interface Decision {
  id: string;
  cueId: string;
  action: DecisionAction;
  actor: string;
  at: string;
}

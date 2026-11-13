/**
 * Core domain types for Ghost Narrator. Times are in milliseconds unless noted.
 * Types live here. Behavior lives in sibling modules re-exported below.
 */

export * from "./config";
export * from "./result";
export * from "./lifecycle";
export * from "./authz";
export * from "./intervals";
export * from "./gaps";
export * from "./scheduler";
export * from "./webvtt/index.ts";

/** Milliseconds from the start of the video. */
export type Millis = number;

export type GapKind = "silence" | "no-speech";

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
  /** Reading time is longer than the on-screen time (REQ-TIT-008). Does not block scheduling. */
  flagged: boolean;
  /** OCR returned no text or failed (REQ-TIT-009). Does not block scheduling. */
  textNotRead: boolean;
}

/** A detected speech span. The scheduler never places a cue on top of it. */
export interface SpeechSpan {
  start: Millis;
  end: Millis;
}

export type CueStatus = "draft" | "approved" | "rejected" | "extended";

/** Where a cue came from. Title-card readings are cues too (REQ-TIT-005). */
export type CueSource = "shot" | "title-card";

export interface Cue {
  id: string;
  shotId: string;
  text: string;
  /** Preferred start time for this cue. */
  anchor: Millis;
  /**
   * Measured spoken length (from Polly speech marks or rendered audio), not an estimate. Required
   * for approved and extended cues. The scheduler checks it only for those statuses.
   */
  duration?: Millis;
  /** Where `duration` came from, when it was measured from rendered audio. */
  durationSource?: "rendered-audio";
  status: CueStatus;
  /** Drafter confidence in [0, 1]. */
  confidence: number;
  source?: CueSource;
  /**
   * Hash of the text, voice id and speaking rate that `duration` was measured for
   * (see `measureHash`). A mismatch with the current hash means the duration is stale.
   */
  measuredHash?: string;
  /** Set on a shorter draft that replaces an unplaced cue (REQ-CRT-006, REQ-REV-015). */
  replacesCueId?: string;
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

/** Sidecar file for extended cues. Times are integer milliseconds (ghost-narrator design, section 3). */
export interface ExtendedSidecar {
  schemaVersion: 1;
  pauses: { cueId: string; atMs: Millis; durationMs: Millis }[];
}

/** Machine-readable reason a cue is unplaced (REQ-SCH-018). */
export type UnplacedReason =
  "no-gap" | "outside-tolerance" | "order-conflict" | "pause-budget" | "pause-max";

export interface Schedule {
  placed: PlacedCue[];
  /** Approved cues that did not fit and need a human decision. */
  unplaced: string[];
  pauses: Pause[];
  /** One reason per id in `unplaced`. Computed, not stored on the cue. */
  reasons: Record<string, UnplacedReason>;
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
  /** Random session id of the owner. Absent on published and demo projects (REQ-SEC-018). */
  ownerSessionId?: string;
  /** Frame rate as a fraction, for example 30000/1001 (REQ-ING-002, REQ-STU-021). */
  frameRateNumerator?: number;
  frameRateDenominator?: number;
  frameRateVariable?: boolean;
  /** Settings used to measure cue durations (REQ-STU-012, REQ-STU-020). */
  voiceId?: string;
  speakingRate?: number;
  /** Names the drafter should keep consistent (REQ-DRF-002). */
  cast?: string[];
}

/** `flag` marks a cue for later review and keeps its status (PC-T07). */
export type DecisionAction = "approve" | "reject" | "edit" | "extend" | "restore" | "flag";

/** One human decision on one cue. Every approval is recorded. */
export interface Decision {
  id: string;
  cueId: string;
  action: DecisionAction;
  /** Derived by the server from the session class, never sent by a client (REQ-SEC-017). */
  actor: string;
  at: string;
  /** Status before and after the decision (REQ-AUD-001). */
  from: CueStatus;
  to: CueStatus;
  /** Optional reject reason or supersession note, at most 280 characters. */
  note?: string;
  /** Client-supplied key that makes a retried decision recognizable. */
  idempotencyKey?: string;
  /** Text before an edit, for the audit diff. */
  previousText?: string;
}

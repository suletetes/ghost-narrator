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
export * from "./speech";
export * from "./export";
export * from "./webvtt/index.ts";
export * from "./instruction-text";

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
  /** Measured spoken length (from Polly speech marks or rendered audio), not an estimate. */
  duration: Millis;
  status: CueStatus;
  /** Drafter confidence in [0, 1]. */
  confidence: number;
  source?: CueSource;
  /**
   * Hash of the text, voice id and speaking rate that `duration` was measured for
   * (see `hashMeasurement` in the worker). A mismatch with the current hash means the duration is stale.
   */
  measuredHash?: string;
  /** Set on a shorter draft that replaces an unplaced cue (REQ-CRT-006, REQ-REV-015). */
  replacesCueId?: string;
  /** How a drafted cue was made, so the draft can be traced (REQ-AUD-003). */
  provenance?: CueProvenance;
}

export interface CueProvenance {
  modelId: string;
  promptVersion: string;
  /** SHA-256 hex of each keyframe the drafter read. */
  imageHashes: string[];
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
  /** Text before an edit, for the audit diff. */
  previousText?: string;
  /** Client retry key for the transition (design 3.1). Scope and lifetime are in design section 5. */
  idempotencyKey?: string;
}

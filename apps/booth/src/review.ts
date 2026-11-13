import { err, ok, schedule, serializeVtt, transition } from "@ghost-narrator/core";
import { measureHash } from "./hash-placeholder";
import type {
  Cue,
  CueStatus,
  Decision,
  DecisionAction,
  Result,
  Schedule,
  UnplacedReason,
} from "@ghost-narrator/core";
import type { StoredBundle } from "./fixture-bundle";

/** Review state over a stored bundle. Pure data: every function returns a new state. */
export interface ReviewState {
  bundle: StoredBundle;
  cues: Cue[];
  decisions: Decision[];
}

export function initialReview(bundle: StoredBundle): ReviewState {
  return { bundle, cues: bundle.cues.map((c) => ({ ...c })), decisions: [] };
}

/**
 * Apply one human decision with the core lifecycle. The Booth never writes a status itself.
 * This slice is read-only over a stored bundle: nothing is sent to a server, so the audit
 * actor is the local label "describer:local" and the decisions live only in this page.
 */
export function applyDecision(
  state: ReviewState,
  cueId: string,
  action: DecisionAction,
  at: string,
  options: { note?: string; newText?: string } = {},
): Result<ReviewState> {
  const cue = state.cues.find((c) => c.id === cueId);
  if (!cue) return err("E_VALIDATION", `Cue ${cueId} is not in this bundle.`);
  const { voiceId, speakingRate } = state.bundle;
  const result = transition(cue, action, "human", {
    decisionId: `d${state.decisions.length + 1}`,
    at,
    currentMeasureHash: measureHash(cue.text, voiceId, speakingRate),
    actorLabel: "describer:local",
    ...(options.note !== undefined ? { note: options.note } : {}),
    ...(options.newText !== undefined ? { newText: options.newText } : {}),
  });
  if (!result.ok) return result;
  return ok({
    bundle: state.bundle,
    cues: state.cues.map((c) => (c.id === cueId ? result.value.cue : c)),
    decisions: [...state.decisions, result.value.decision],
  });
}

function scheduleFor(state: ReviewState): Schedule | null {
  const { bundle } = state;
  const result = schedule({
    durationMs: bundle.durationMs,
    speech: bundle.speech,
    readAloud: bundle.readAloud,
    shots: bundle.shots,
    cues: state.cues,
    config: bundle.config,
  });
  return result.ok ? result.value : null;
}

export type Placement =
  | { kind: "not-scheduled" }
  | { kind: "placed"; start: number; end: number }
  | { kind: "paused"; at: number; duration: number }
  | { kind: "unplaced"; reason: UnplacedReason };

/** Where the core scheduler puts one cue. Draft and rejected cues are not scheduled. */
export function placementFor(state: ReviewState, cueId: string): Placement {
  const s = scheduleFor(state);
  if (!s) return { kind: "not-scheduled" };
  const placed = s.placed.find((p) => p.cueId === cueId);
  if (placed) return { kind: "placed", start: placed.start, end: placed.end };
  const pause = s.pauses.find((p) => p.cueId === cueId);
  if (pause) return { kind: "paused", at: pause.at, duration: pause.duration };
  const reason = s.reasons[cueId];
  if (reason && s.unplaced.includes(cueId)) return { kind: "unplaced", reason };
  return { kind: "not-scheduled" };
}

export interface ReviewSummary {
  total: number;
  /** Approved, extended or rejected. */
  reviewed: number;
  draft: number;
  approved: number;
  rejected: number;
  unplaced: number;
  readyToExport: boolean;
}

export function reviewSummary(state: ReviewState): ReviewSummary {
  const count = (status: CueStatus) => state.cues.filter((c) => c.status === status).length;
  const draft = count("draft");
  const unplaced = scheduleFor(state)?.unplaced.length ?? 0;
  const total = state.cues.length;
  return {
    total,
    reviewed: total - draft,
    draft,
    approved: count("approved"),
    rejected: count("rejected"),
    unplaced,
    readyToExport: total > 0 && draft === 0 && unplaced === 0,
  };
}

/**
 * WebVTT holding approved, placed cues only, written by the core serializer. Draft, rejected,
 * extended and unplaced cues never reach the file.
 */
export function exportApprovedVtt(state: ReviewState): { vtt: string; cueCount: number } {
  const s = scheduleFor(state);
  const approved = new Set(state.cues.filter((c) => c.status === "approved").map((c) => c.id));
  const placed = (s?.placed ?? []).filter((p) => approved.has(p.cueId));
  return { vtt: serializeVtt(placed, [], state.cues), cueCount: placed.length };
}

export interface KeyInput {
  key: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  inTextField: boolean;
  inCueList: boolean;
  singleKeyOn: boolean;
}

/**
 * Review keys (ui.md section 16, GAP-031, GAP-052). A and R act only inside the cue list,
 * never in a text field, never with a modifier, never on key repeat, and not at all when
 * single-key shortcuts are off. A approves a Draft cue and restores a Rejected cue to Draft.
 */
export function keyToAction(input: KeyInput, status: CueStatus): DecisionAction | null {
  if (!input.singleKeyOn || !input.inCueList || input.inTextField || input.repeat) return null;
  if (input.ctrlKey || input.metaKey || input.altKey || input.shiftKey) return null;
  const key = input.key.toLowerCase();
  if (key === "a") {
    if (status === "draft") return "approve";
    if (status === "rejected") return "restore";
    return null;
  }
  if (key === "r") {
    return status === "draft" || status === "approved" || status === "extended" ? "reject" : null;
  }
  return null;
}

/** Words per second used for the labelled estimate. A real voice measurement replaces it. */
const ESTIMATE_MS_PER_WORD = 400;

/**
 * Stand-in for a voice measurement. The Booth has no voice here, so a stale duration is
 * refreshed with a word-count estimate. Callers must label the result as an estimate.
 */
export function estimateDurationMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words * ESTIMATE_MS_PER_WORD;
}

/** Record an estimated duration and the matching hash so the cue can be approved again. */
export function remeasureEstimate(state: ReviewState, cueId: string): Result<ReviewState> {
  const cue = state.cues.find((c) => c.id === cueId);
  if (!cue) return err("E_VALIDATION", `Cue ${cueId} is not in this bundle.`);
  if (cue.text.trim() === "") return err("E_VALIDATION", "A cue with no text cannot be measured.");
  const { voiceId, speakingRate } = state.bundle;
  const next: Cue = {
    ...cue,
    duration: estimateDurationMs(cue.text),
    measuredHash: measureHash(cue.text, voiceId, speakingRate),
  };
  return ok({ ...state, cues: state.cues.map((c) => (c.id === cueId ? next : c)) });
}

export interface ApproveAllPlan {
  /** Draft cues that the core lifecycle accepts for approval right now. */
  eligible: string[];
  /** Draft cues the lifecycle refuses, with the reason. They stay Draft. */
  blocked: { cueId: string; reason: string }[];
}

/** What "Approve all" would do. It only ever touches Draft cues, never Rejected ones. */
export function approveAllPlan(state: ReviewState, at: string): ApproveAllPlan {
  const plan: ApproveAllPlan = { eligible: [], blocked: [] };
  for (const cue of state.cues) {
    if (cue.status !== "draft") continue;
    const r = applyDecision(state, cue.id, "approve", at);
    if (r.ok) plan.eligible.push(cue.id);
    else plan.blocked.push({ cueId: cue.id, reason: r.error.message });
  }
  return plan;
}

/** Approve every eligible Draft cue, one decision each, so the audit log stays per cue. */
export function approveAll(state: ReviewState, at: string): ReviewState {
  let next = state;
  for (const id of approveAllPlan(state, at).eligible) {
    const r = applyDecision(next, id, "approve", at);
    if (r.ok) next = r.value;
  }
  return next;
}

export const REJECT_REASONS = [
  { code: "inaccurate", label: "Inaccurate for the shot" },
  { code: "too-long", label: "Too long for the gap" },
  { code: "redundant", label: "Repeats the dialogue" },
  { code: "style", label: "Style or tone" },
  { code: "other", label: "Other" },
] as const;

export type RejectReasonCode = (typeof REJECT_REASONS)[number]["code"];

export const NOTE_LIMIT = 280;

/** Compose the audit note: the reason label, then the optional free text. */
export function rejectNote(code: string, text: string): Result<string> {
  const reason = REJECT_REASONS.find((r) => r.code === code);
  if (!reason) return err("E_VALIDATION", "Choose a reason for the rejection.");
  const extra = text.trim();
  if (code === "other" && extra === "") {
    return err("E_VALIDATION", "Describe the reason when you choose Other.");
  }
  const note = extra ? `${reason.label}: ${extra}` : reason.label;
  if (note.length > NOTE_LIMIT) {
    return err("E_VALIDATION", `The reason is longer than ${NOTE_LIMIT} characters.`);
  }
  return ok(note);
}

import type { Cue, CueStatus, Decision, DecisionAction } from "./index";
import { err, ok } from "./result";
import type { Result } from "./result";

export type Actor = "human" | "system";

export const NOTE_MAX_CHARS = 280;

export interface TransitionOptions {
  /** Id for the decision record. Passed in so the function stays pure. */
  decisionId: string;
  /** ISO timestamp for the decision record. Passed in so the function stays pure. */
  at: string;
  /** Required for `edit`. */
  newText?: string;
  /** Reject reason or supersession note, at most 280 characters. */
  note?: string;
  /** Hash of the cue's current text, voice and rate. Required to approve a draft (REQ-REV-014). */
  currentMeasureHash?: string;
  /** Audit actor label derived by the server, for example `describer:ab12cd`. Defaults to the actor class. */
  actorLabel?: string;
  /** Copied onto the decision. The caller uses it to detect a retried request. */
  idempotencyKey?: string;
  /**
   * True when another approved or extended cue is in the same shot, and that cue is not the one
   * this draft replaces. The caller computes it (AC-LIFE-5).
   */
  otherActiveInShot?: boolean;
  /**
   * Whether the pause for an extend fits the max and budget. The caller computes it with a schedule
   * dry run (AC-LIFE-6) and passes `false` when it does not fit. When it is omitted, this function
   * makes no fit check, and the scheduler still labels a pause that does not fit.
   */
  extendFits?: boolean;
}

export interface SupersedeOptions extends TransitionOptions {
  /** Id for the decision that rejects the replaced cue. */
  supersededDecisionId: string;
}

/**
 * Not a cryptographic hash. It only has to differ when the text, voice or rate differ,
 * so a stale duration is noticed (REQ-REV-014). Fields are length prefixed to avoid shifted collisions.
 */
export function measureHash(text: string, voiceId: string, speakingRate: number): string {
  const input = [text, voiceId, String(speakingRate)].map((f) => `${f.length}:${f}`).join("|");
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

const TABLE: Record<string, CueStatus> = {
  "draft/edit": "draft",
  "draft/approve": "approved",
  "draft/reject": "rejected",
  "approved/edit": "draft",
  "approved/extend": "extended",
  "approved/reject": "rejected",
  "extended/approve": "approved",
  "extended/edit": "draft",
  "extended/reject": "rejected",
  "rejected/restore": "draft",
  "draft/flag": "draft",
  "approved/flag": "approved",
  "extended/flag": "extended",
  "rejected/flag": "rejected",
};

function illegal<T>(cue: Cue, action: DecisionAction, why?: string): Result<T> {
  return err("E_STATE_ILLEGAL_TRANSITION", why ?? `Cannot ${action} a cue that is ${cue.status}.`);
}

/**
 * Apply one human decision to a cue. Pure: the input cue is never changed, and an illegal
 * transition returns an error with no side effects (REQ-REV-010, REQ-REV-011).
 * The `extend` guard (pause fits max and budget) is enforced by the scheduler, which labels
 * a pause that does not fit `pause-budget`; it is not duplicated here.
 */
export function transition(
  cue: Cue,
  action: DecisionAction,
  actor: Actor,
  options: TransitionOptions,
): Result<{ cue: Cue; decision: Decision }> {
  if (actor !== "human") {
    return illegal(cue, action, "Only a human can change a cue's review status.");
  }
  const to = TABLE[`${cue.status}/${action}`];
  if (!to) return illegal(cue, action);

  const { note } = options;
  if (note !== undefined && note.length > NOTE_MAX_CHARS) {
    return err("E_VALIDATION", `Note is longer than ${NOTE_MAX_CHARS} characters.`);
  }

  const next: Cue = { ...cue, status: to };
  const decision: Decision = {
    id: options.decisionId,
    cueId: cue.id,
    action,
    actor: options.actorLabel ?? actor,
    at: options.at,
    from: cue.status,
    to,
  };
  if (note !== undefined) decision.note = note;
  if (options.idempotencyKey !== undefined) decision.idempotencyKey = options.idempotencyKey;

  if (action === "extend" && options.extendFits === false) {
    return err("E_PAUSE_DOES_NOT_FIT", "The pause does not fit the pause max or budget.");
  }

  if (action === "edit") {
    const text = options.newText?.trim();
    if (!text) return err("E_VALIDATION", "Edited text must not be empty.");
    decision.previousText = cue.text;
    next.text = text;
    // measuredHash is kept on purpose: it no longer matches the hash of the new text.
  }

  if (action === "approve" && cue.status === "draft") {
    if (cue.text.trim() === "")
      return illegal(cue, action, "A cue with no text cannot be approved.");
    if (options.currentMeasureHash === undefined) {
      return err("E_VALIDATION", "The current measure hash is required to approve a draft.");
    }
    if (cue.measuredHash === undefined || options.currentMeasureHash !== cue.measuredHash) {
      return err(
        "E_MEASURE_STALE",
        "Duration is missing or out of date for the current text, voice or rate.",
      );
    }
    if (options.otherActiveInShot) {
      return illegal(cue, action, "Another approved or extended cue already holds this shot.");
    }
  }

  return ok({ cue: next, decision });
}

/**
 * Approve a draft that replaces another cue and reject the replaced cue in the same
 * operation (REQ-REV-015). Two decisions, the rejection first, both by the same actor.
 */
export function supersede(
  draft: Cue,
  replaced: Cue,
  actor: Actor,
  options: SupersedeOptions,
): Result<{ cue: Cue; replaced: Cue; decisions: [Decision, Decision] }> {
  if (draft.replacesCueId !== replaced.id) {
    return err("E_VALIDATION", "The draft does not replace this cue.");
  }
  const approve = transition(draft, "approve", actor, options);
  if (!approve.ok) return approve;
  const reject = transition(replaced, "reject", actor, {
    ...options,
    decisionId: options.supersededDecisionId,
    note: `Replaced by ${draft.id}`,
  });
  if (!reject.ok) return reject;
  return ok({
    cue: approve.value.cue,
    replaced: reject.value.cue,
    decisions: [reject.value.decision, approve.value.decision],
  });
}

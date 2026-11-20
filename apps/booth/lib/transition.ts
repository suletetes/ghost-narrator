import type { Decision, DecisionAction, Project, Result, Session } from "@ghost-narrator/core";
import { DEFAULT_SCHEDULER_CONFIG, schedule } from "@ghost-narrator/core";
import {
  allowedActions,
  authorizeProject,
  err,
  normalizeCueText,
  ok,
  supersede,
  transition,
} from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";
import { claimGeneration } from "./gate";
import { MEASURER_NOT_CONFIGURED, rateOf } from "./cue-measure";
import type { BoothCueMeasurer } from "./cue-measure";
import { instructionPhrasesIn } from "./instruction-text";
import { EMPTY_TIMELINE, IdempotencyConflictError, VersionConflictError } from "./repository/types";
import type { BoothRepository, FlagRecord, StoredCue, TransitionCommit } from "./repository/types";
import {
  acquireIdempotency,
  completedIdempotency,
  idempotencyScope,
  isReplayable,
  releaseOnFailure,
} from "./idempotency";
import { auditActorLabel } from "./session";

/** Write limit per session (REQ-SEC-024, Assumption A-20). */
export const WRITES_PER_MINUTE = 30;

/** An idempotency key is kept for 24 hours (Assumption A-22). */
export const IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface TransitionDeps {
  repo: BoothRepository;
  measurer: BoothCueMeasurer;
  voiceIds: readonly string[];
  /** Daily generation cap. An edit re-measures the cue, which is a paid call (REQ-SEC-007). */
  cap: number;
  now: Date;
  newId: () => string;
}

export interface TransitionInput {
  cueId: string;
  action: DecisionAction;
  /** The cue version the client read. A different stored version is a conflict. */
  version: number;
  idempotencyKey: string;
  text?: string | undefined;
  note?: string | undefined;
  /** Optional. When sent, it must equal the server's hash of the current text, voice and rate. */
  currentMeasureHash?: string | undefined;
}

/**
 * Whether the cue, once extended, gets a pause from the core scheduler (REQ-STU-006 extend, AC-LIFE-6).
 * The dry run uses the stored timeline and the other cues as they are. A pause that exceeds pause max or
 * the budget is not placed, so the extend does not fit.
 */
export async function extendFits(
  repo: BoothRepository,
  project: Project,
  cues: readonly StoredCue[],
  cueId: string,
): Promise<boolean> {
  const timeline = (await repo.getTimeline(project.id)) ?? EMPTY_TIMELINE;
  const hypothetical = cues.map((c) =>
    c.id === cueId ? { ...c, status: "extended" as const } : c,
  );
  const result = schedule({
    durationMs: project.durationMs,
    speech: timeline.speech.map((s) => ({ start: s.start, end: s.end })),
    readAloud: timeline.readAloud,
    shots: timeline.shots,
    cues: hypothetical,
    config: DEFAULT_SCHEDULER_CONFIG,
  });
  return result.ok && result.value.pauses.some((p) => p.cueId === cueId);
}

export interface TransitionResult {
  cue: StoredCue;
  decisions: Decision[];
}

/** An ISO time `ms` milliseconds after `iso`. */
function laterBy(iso: string, ms: number): string {
  return new Date(Date.parse(iso) + ms).toISOString();
}

function versionConflict() {
  return err<never>(
    "E_VERSION_CONFLICT",
    "The cue changed since you read it. Reload and try again.",
  );
}

/** The voice and rate a cue is measured with. The project's values win over the first configured voice. */
export function measureContext(
  project: Project,
  voiceIds: readonly string[],
): { voiceId: string; rate: number } {
  return { voiceId: project.voiceId ?? voiceIds[0] ?? "", rate: rateOf(project.speakingRate) };
}

/**
 * Apply one review decision to a cue (REQ-REV-003, REQ-REV-014, REQ-STU-005, REQ-STU-027).
 *
 * Order of checks: the project and owner, then the write limit, then a stored idempotency result,
 * then the cue version, then the measurement hash, then whether core allows the action from the
 * cue's status. Only after that does an edit claim a generation slot and re-measure the new text
 * through the measurer. Nothing is written unless every check passes. The actor is always the
 * session's label. A client actor is never read.
 */
export async function applyTransition(
  deps: TransitionDeps,
  session: Session,
  projectId: string,
  input: TransitionInput,
): Promise<Result<TransitionResult>> {
  const { repo } = deps;
  const project = await repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;

  const minute = deps.now.toISOString().slice(0, 16);
  const withinLimit = await repo.claimCounter(`WRITE#${session.id}#${minute}`, WRITES_PER_MINUTE);
  if (!withinLimit) {
    return err("E_RATE_LIMITED", "Too many requests. Wait a minute.");
  }

  const scope = idempotencyScope(
    projectId,
    session.id,
    input.cueId,
    input.action,
    input.idempotencyKey,
  );
  const stored = await repo.getIdempotency(scope);
  if (isReplayable(stored, deps.now.getTime())) {
    return ok(stored.response as TransitionResult);
  }

  const cues = await repo.listCues(projectId);
  const current = cues.find((c) => c.id === input.cueId);
  if (!current) return err("E_NOT_FOUND", "Cue not found.");
  if (current.version !== input.version) return versionConflict();

  const { voiceId, rate } = measureContext(auth.value, deps.voiceIds);
  const serverHash = hashMeasurement(current.text, voiceId, rate);
  if (input.currentMeasureHash !== undefined && input.currentMeasureHash !== serverHash) {
    return err("E_MEASURE_STALE", "The duration is out of date for the current text.");
  }

  if (!allowedActions(current.status).includes(input.action)) {
    return err(
      "E_STATE_ILLEGAL_TRANSITION",
      `Cannot ${input.action} a cue that is ${current.status}.`,
    );
  }

  let newText: string | undefined;
  if (input.action === "edit") {
    newText = normalizeCueText(input.text ?? "");
    if (newText === "") return err("E_VALIDATION", "Edited text must not be empty.");
    if (!deps.measurer.configured) return err("E_POLLY", MEASURER_NOT_CONFIGURED);
  }

  // Claim the scope before the paid generation and the Polly call, so two concurrent identical
  // requests cannot both spend a slot (BUG-006). The claim holds no replayable response yet.
  const expiresAt = new Date(deps.now.getTime() + IDEMPOTENCY_WINDOW_MS).toISOString();
  const acquired = await acquireIdempotency(repo, scope, expiresAt, deps.now.getTime());
  if (acquired.kind === "replay") return ok(acquired.response as TransitionResult);
  if (acquired.kind === "busy") {
    return err("E_RATE_LIMITED", "A matching request is in progress. Try again shortly.");
  }
  // Any failure after the claim releases it, so a retry with the same key does the work again.
  const abort = <T>(result: T): Promise<T> => releaseOnFailure(repo, scope, result);

  let working: StoredCue = current;
  let measured: { measuredHash: string; duration: number } | null = null;
  if (input.action === "edit" && newText !== undefined) {
    const gate = await claimGeneration({ repo, session, now: deps.now, cap: deps.cap });
    if (!gate.ok) return abort(gate);
    const rendered = await deps.measurer.measureAndRender({
      projectId,
      cueId: current.id,
      text: newText,
      voiceId,
      rate,
    });
    if (!rendered.ok) return abort(rendered);
    measured = { measuredHash: rendered.value.measuredHash, duration: rendered.value.durationMs };
  }

  const otherActiveInShot = cues.some(
    (c) =>
      c.id !== current.id &&
      c.shotId === current.shotId &&
      c.id !== current.replacesCueId &&
      (c.status === "approved" || c.status === "extended"),
  );
  const actor = auditActorLabel(session);
  if (!actor.ok) return abort(actor);
  const base = {
    decisionId: deps.newId(),
    at: deps.now.toISOString(),
    actorLabel: actor.value,
    currentMeasureHash: serverHash,
    otherActiveInShot,
    ...(input.action === "extend"
      ? { extendFits: await extendFits(repo, auth.value, cues, current.id) }
      : {}),
    ...(newText !== undefined ? { newText } : {}),
    ...(input.note !== undefined ? { note: input.note } : {}),
  };

  const idempotencyFor = (response: TransitionResult) => ({
    scope,
    record: completedIdempotency(response, expiresAt),
  });
  const flagsFor = (cue: StoredCue, text: string | undefined): FlagRecord[] =>
    text !== undefined && instructionPhrasesIn(text).length > 0
      ? [
          {
            // The text stays as written. The flag shows the review panel why the cue needs a look (REQ-SEC-023).
            id: deps.newId(),
            cueId: cue.id,
            action: "flag",
            actor: "system:instruction-check",
            at: deps.now.toISOString(),
            from: cue.status,
            to: cue.status,
            reason: "instruction-phrase",
          },
        ]
      : [];

  let persisted: TransitionResult;
  let commit: TransitionCommit;
  if (
    input.action === "approve" &&
    current.status === "draft" &&
    current.replacesCueId !== undefined
  ) {
    const replaced = cues.find((c) => c.id === current.replacesCueId);
    if (!replaced) return abort(err("E_NOT_FOUND", "The cue this draft replaces was not found."));
    const r = supersede(current, replaced, "human", {
      ...base,
      supersededDecisionId: deps.newId(),
    });
    if (!r.ok) return abort(r);
    const nextReplaced: StoredCue = { ...r.value.replaced, version: replaced.version + 1 };
    const nextCue: StoredCue = { ...r.value.cue, version: current.version + 1 };
    // The rejection of the replaced cue is recorded first (REQ-REV-015): the approval is 1 ms later,
    // so the order holds whatever the random ids are.
    const [rejection, approval] = r.value.decisions;
    const decisions = [rejection, { ...approval, at: laterBy(approval.at, 1) }];
    persisted = { cue: nextCue, decisions };
    commit = {
      cues: [
        { cue: nextReplaced, expectedVersion: replaced.version },
        { cue: nextCue, expectedVersion: current.version },
      ],
      decisions,
      // A shortened draft can carry an instruction phrase too.
      flags: flagsFor(nextCue, nextCue.text),
      idempotency: idempotencyFor(persisted),
    };
  } else {
    const r = transition(working, input.action, "human", base);
    if (!r.ok) return abort(r);
    working = { ...r.value.cue, version: current.version + 1 };
    if (measured !== null) {
      working = { ...working, measuredHash: measured.measuredHash, duration: measured.duration };
    }
    persisted = { cue: working, decisions: [r.value.decision] };
    commit = {
      cues: [{ cue: working, expectedVersion: current.version }],
      decisions: [r.value.decision],
      flags: flagsFor(working, newText),
      idempotency: idempotencyFor(persisted),
    };
  }

  // The final response is written in the same transaction as the cues and decisions, conditionally
  // on the pending claim still being ours. A failed commit leaves no replayable success (BUG-005).
  try {
    await repo.commitTransition(projectId, commit);
  } catch (error) {
    if (error instanceof IdempotencyConflictError) {
      const done = await repo.getIdempotency(scope);
      if (isReplayable(done, deps.now.getTime())) return ok(done.response as TransitionResult);
      return abort(err("E_VERSION_CONFLICT", "The request was completed by another call."));
    }
    if (error instanceof VersionConflictError) return abort(versionConflict());
    await repo.releaseIdempotency(scope);
    throw error;
  }
  return ok(persisted);
}

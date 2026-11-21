import type {
  Cue,
  Decision,
  IdentifiedSpeechSpan,
  Project,
  ReadAloud,
  SessionClass,
  Shot,
  SpeechCorrection,
} from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";

/**
 * The analysis run of one project. `active` is true from the start request until the run ends.
 * `updatedAt` moves with each write. A run with no write for 900 seconds is ended (N-11).
 */
export interface RunRecord {
  active: boolean;
  cancelRequested: boolean;
  startedAt: string;
  updatedAt: string;
  /** The id the Booth sent the Worker for this run. The Worker ends only the run with its id. */
  attempt?: string;
}

/** A cue with the version the review gate checks. Every write increments `version` (REQ-STU-027). */
export type StoredCue = Cue & { version: number };

/**
 * A stored response for one idempotency key, kept for 24 hours (Assumption A-22).
 *
 * A claim is first stored as `pending` and holds no response. The response is written together with
 * the business write (or immediately after it for work that happens outside this repository). A
 * pending record is never replayed as a success: if the business write fails, the claim is released
 * and a retry does the work again (BUG-005).
 */
export interface IdempotencyRecord {
  /** Absent while the claim is pending; present once the operation committed. */
  response?: unknown;
  expiresAt: string;
  /** True while the claim is held and its response has not been committed. Not replayable. */
  pending?: boolean;
}

/**
 * The timeline inputs of one project: speech spans, read-aloud blocks and shots. `version` changes
 * with each speech edit (REQ-SPC-005). `corrections` is the append-only speech audit (REQ-AUD-006).
 */
export interface Timeline {
  version: number;
  speech: IdentifiedSpeechSpan[];
  readAloud: ReadAloud[];
  shots: Shot[];
  corrections: SpeechCorrection[];
}

/**
 * A flag on a cue (REQ-STU-011, REQ-AUD-001). It is a separate record: it never changes a cue status,
 * so `from` and `to` hold the same status.
 */
export interface FlagRecord {
  id: string;
  cueId: string;
  action: "flag";
  actor: string;
  at: string;
  from: Cue["status"];
  to: Cue["status"];
  /**
   * Set when the server flags the text itself: an edited cue contains a listed instruction phrase
   * (REQ-SEC-023). Absent for a flag a person sent.
   */
  reason?: "instruction-phrase";
}

export const EMPTY_TIMELINE: Timeline = {
  version: 0,
  speech: [],
  readAloud: [],
  shots: [],
  corrections: [],
};

/** One server-side session. `idHash` is the SHA-256 of the session cookie token (never the raw token). */
export interface SessionRecord {
  idHash: string;
  /**
   * The stable session id, when it differs from `idHash`. A token rotation on promotion stores the
   * same session under a new token hash and keeps this id, so owned projects stay with it.
   */
  sessionId?: string;
  class: SessionClass;
  createdAt: string;
  expiresAt: string;
}

/**
 * Storage for the Booth. DynamoDB in production (`DynamoRepository`), in memory in tests
 * (`MemoryRepository`). Both pass the same contract test (apps/booth/test/repository.test.ts).
 *
 * There is no method that updates or deletes a decision. Decisions leave the store only when their
 * project is deleted (REQ-AUD-002, BS-T03 acceptance).
 */
/**
 * Optional secondary generation caps (BUG-012). The global day cap is always enforced. A scope is
 * only claimed when both its id and its limit are present, so leaving a limit unset preserves the
 * documented global-only contract.
 */
export interface GenerationScopes {
  sessionId?: string | undefined;
  sessionCap?: number | undefined;
  address?: string | undefined;
  addressCap?: number | undefined;
}

/**
 * The counter keys one generation claims. Shared by the claim and its refund so a slot taken
 * before a failed worker launch is returned to exactly the buckets it came from (audit finding 4).
 */
export function generationCounterKeys(utcDay: string, scopes: GenerationScopes = {}): string[] {
  const keys = [`CAP#${utcDay}`];
  if (scopes.sessionId !== undefined && scopes.sessionCap !== undefined) {
    keys.push(`CAP#${utcDay}#session#${scopes.sessionId}`);
  }
  if (scopes.address !== undefined && scopes.addressCap !== undefined) {
    keys.push(`CAP#${utcDay}#addr#${scopes.address}`);
  }
  return keys;
}

export interface BoothRepository {
  putProject(project: Project): Promise<void>;
  /**
   * Replace the project only when the stored project still equals `seen`, the copy the caller read.
   * A different stored project throws VersionConflictError and changes nothing (V-4). A worker write
   * to the same item between the read and this write is therefore not overwritten.
   */
  writeProject(project: Project, seen: Project): Promise<void>;
  getProject(id: string): Promise<Project | null>;
  listProjects(): Promise<Project[]>;
  /** Removes the project, its cues and its decisions. A missing project is not an error. */
  deleteProject(id: string): Promise<void>;

  /** Insert or replace one cue, with no version check. Used to seed data. Requests use `writeCues`. */
  putCue(projectId: string, cue: StoredCue): Promise<void>;
  /**
   * Write the given cues together. Each one is written only when the stored cue still has the version
   * the caller read. If any cue has a different version, nothing is written and VersionConflictError
   * is thrown (REQ-STU-027). Cues are the only mutable project records besides the project.
   */
  writeCues(projectId: string, writes: CueWrite[]): Promise<void>;
  /**
   * Writes one review step as a unit: the cues (each only at its expected version), the decisions,
   * any flags and the final idempotency response. Either all are stored or none is (REQ-AUD-001), so
   * a status change never exists without its decision. A stale cue throws VersionConflictError. A
   * decision id that is already stored throws DuplicateDecisionError. The idempotency put is
   * conditional on the scope still being pending, so a failed write cannot leave a replayable
   * success behind (BUG-005).
   */
  commitTransition(projectId: string, commit: TransitionCommit): Promise<void>;
  listCues(projectId: string): Promise<StoredCue[]>;

  /** Append one decision. A decision id that is already stored is refused (DuplicateDecisionError). */
  appendDecision(projectId: string, decision: Decision): Promise<void>;
  /** Decisions in the order they were recorded (by `at`, then by id). */
  listDecisions(projectId: string): Promise<Decision[]>;

  getSession(idHash: string): Promise<SessionRecord | null>;
  putSession(record: SessionRecord): Promise<void>;
  /**
   * Promote a session to a new token atomically (F11). The new record is created only when its key is
   * free and the stored body at `oldKey` still equals `oldRecord`. On success the old key holds
   * `expiredRecord` (an expired visitor), so an old cookie never carries describer rights. Returns
   * false and changes nothing when either condition fails. The session id and owned projects stay.
   */
  rotateSessionToken(
    oldKey: string,
    oldRecord: SessionRecord,
    newRecord: SessionRecord,
    expiredRecord: SessionRecord,
  ): Promise<boolean>;

  /**
   * Take one slot of the day's generation cap (REQ-CST-005). Returns false, and changes nothing,
   * when any active counter is at its limit or a limit is 0 or less. All counters are claimed in one
   * atomic operation, so a failure on a secondary cap never leaks a slot from the global one (BUG-012).
   */
  claimGenerationSlot(utcDay: string, cap: number, scopes?: GenerationScopes): Promise<boolean>;

  /**
   * Return one slot to each counter a generation claimed, when a claimed run could not be launched.
   * Counters never go below zero, and a bucket that was never claimed is untouched. The keys are the
   * same ones `generationCounterKeys` produced for the claim (audit finding 4).
   */
  refundGenerationSlot(utcDay: string, scopes?: GenerationScopes): Promise<void>;

  /**
   * Add one to a named counter if it is below `limit`. Returns false, and changes nothing, when it is
   * at the limit or `limit` is 0 or less. Used for the write rate limit (A-20). It is atomic.
   */
  claimCounter(key: string, limit: number): Promise<boolean>;

  getTimeline(projectId: string): Promise<Timeline | null>;

  /** Flags in the order they were recorded. Append only. */
  appendFlag(projectId: string, flag: FlagRecord): Promise<void>;
  listFlags(projectId: string): Promise<FlagRecord[]>;
  /** Replace the timeline with no version check. Used to seed data. Requests use `writeTimeline`. */
  putTimeline(projectId: string, timeline: Timeline): Promise<void>;
  /**
   * Replace the timeline only when the stored version is `expectedVersion`. A project with no stored
   * timeline has version 0 (REQ-SPC-005). A mismatch throws VersionConflictError and changes nothing.
   */
  writeTimeline(projectId: string, timeline: Timeline, expectedVersion: number): Promise<void>;

  getIdempotency(scope: string): Promise<IdempotencyRecord | null>;
  putIdempotency(scope: string, record: IdempotencyRecord): Promise<void>;
  /**
   * Atomically claim an idempotency scope: store `record` only when the scope is still free. Returns
   * null when this call claimed it, or the already stored record when another call got there first.
   * The caller decides whether a stored record is still live by checking its `expiresAt`; an expired
   * record is not a claim and may be replaced by the following write. (O1)
   *
   * Callers pass a `pending` record with no response. The final response is written by
   * `commitTransition`/`finalizeIdempotency` only after the business write succeeds (BUG-005).
   */
  claimIdempotency(scope: string, record: IdempotencyRecord): Promise<IdempotencyRecord | null>;
  /**
   * Replace a stored claim with `record` only while the stored body is still `expected`. Used to
   * take over an expired claim: two callers that read the same expired record cannot both win, so
   * only one starts the paid operation (audit finding 2). Returns false when the scope changed.
   */
  takeoverIdempotency(
    scope: string,
    expected: IdempotencyRecord,
    record: IdempotencyRecord,
  ): Promise<boolean>;
  /**
   * Replace a pending claim with its committed response, but only while the scope is still pending
   * (or was never claimed). A completed record is never overwritten, so a stale writer cannot turn
   * a successful response into a different one. Returns false when the scope is already completed.
   */
  finalizeIdempotency(scope: string, record: IdempotencyRecord): Promise<boolean>;
  /** Delete a pending claim after a failed operation so the same key can be retried. */
  releaseIdempotency(scope: string): Promise<void>;

  /** The current analysis run, or null when none was ever started. */
  getRun(projectId: string): Promise<RunRecord | null>;
  putRun(projectId: string, run: RunRecord): Promise<void>;
  /**
   * Store `run` only when the stored body still equals `expected` (F15). Liveness settlement and cancel
   * read a run, then write a new one; a concurrent Worker write must not be overwritten. Returns false
   * and changes nothing on a mismatch, so the caller can re-read and retry. It is atomic.
   */
  putRunIfUnchanged(projectId: string, run: RunRecord, expected: RunRecord): Promise<boolean>;
  /**
   * Store `run` only when no run is active for the project. Returns false and changes nothing when one
   * is. Two starts that read "no run" both call this, and only one returns true (REQ-STU-023). It is atomic.
   */
  claimRun(projectId: string, run: RunRecord): Promise<boolean>;
  /** Stage records the Worker writes. One record per stage name; the newest write wins. */
  getStages(projectId: string): Promise<StageRecord[]>;
  putStage(record: StageRecord): Promise<void>;
  /**
   * Store `record` only when the stored stage body still equals `expected` (F15). A stale liveness
   * settlement must not turn a stage the Worker just finished into a timeout. Returns false and changes
   * nothing on a mismatch. It is atomic.
   */
  putStageIfUnchanged(record: StageRecord, expected: StageRecord): Promise<boolean>;
}

/** Raised when a decision id is appended a second time. */
export class DuplicateDecisionError extends Error {
  constructor(decisionId: string) {
    super(`Decision ${decisionId} is already recorded.`);
    this.name = "DuplicateDecisionError";
  }
}

/**
 * Raised when a versioned write (a cue, or the speech timeline) finds a stored version other than the
 * one the caller read (REQ-STU-027). The write changes nothing.
 */
export class VersionConflictError extends Error {
  constructor() {
    super("The record changed after it was read. Nothing was written.");
    this.name = "VersionConflictError";
  }
}

/** Raised when a commit finds its idempotency scope already completed by another writer. */
export class IdempotencyConflictError extends Error {
  constructor(readonly scope: string) {
    super("The idempotency scope was already completed. Nothing was written.");
    this.name = "IdempotencyConflictError";
  }
}

/** Everything one review step writes. See `BoothRepository.commitTransition`. */
export interface TransitionCommit {
  cues: CueWrite[];
  decisions: Decision[];
  flags: FlagRecord[];
  idempotency: { scope: string; record: IdempotencyRecord };
}

/** One cue write. It applies only when the stored cue still has `expectedVersion`. */
export interface CueWrite {
  cue: StoredCue;
  expectedVersion: number;
}

/** Keeps the decision order defined when two decisions share a timestamp. */
export function compareDecisions(a: Decision, b: Decision): number {
  if (a.at !== b.at) return a.at < b.at ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

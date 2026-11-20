import type { Result, Session } from "@ghost-narrator/core";
import { authorizeProject, err, ok } from "@ghost-narrator/core";
import { MAX_SHORTENED_DRAFTS } from "@ghost-narrator/worker/src/drafter/critic";
import { claimGeneration } from "./gate";
import { runSchedule } from "./schedule";
import type { BoothRepository, StoredCue } from "./repository/types";
import {
  acquireIdempotency,
  completedIdempotency,
  idempotencyScope,
  isReplayable,
  releaseOnFailure,
} from "./idempotency";
import { IDEMPOTENCY_WINDOW_MS } from "./transition";
import type { WorkerCaller } from "./worker";

export interface ShortenDeps {
  repo: BoothRepository;
  worker: WorkerCaller;
  now: Date;
  /** Daily generation cap. The critic call is a paid call (REQ-SEC-007). */
  cap: number;
}

/**
 * Asks the Worker for a shorter draft of an approved cue that the scheduler could not place
 * (REQ-CRT-003, action A12). The request is refused unless the cue is approved and unplaced, and
 * the cue has fewer than two shortened drafts (A-08, REQ-CRT-007). The gate runs before the Worker
 * is called, so a refused request makes no paid call. The Worker enforces the cap again.
 * Returns the new draft, which replaces the cue and stays in draft until a person approves it.
 */
export async function shortenCue(
  deps: ShortenDeps,
  session: Session,
  projectId: string,
  cueId: string,
  /** Optional caller key. Without one, the scope is derived from the cue's current draft count. */
  idempotencyKey?: string | undefined,
): Promise<Result<StoredCue>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  const cues = await deps.repo.listCues(projectId);
  const cue = cues.find((c) => c.id === cueId);
  if (!cue) return err("E_NOT_FOUND", "Cue not found.");
  if (cue.status !== "approved") {
    return err("E_STATE_ILLEGAL_TRANSITION", "Only an approved cue can get a shorter version.");
  }
  const scheduled = await runSchedule({ repo: deps.repo }, session, projectId);
  if (!scheduled.ok) return scheduled;
  const placed =
    scheduled.value.placed.some((p) => p.cueId === cueId) ||
    scheduled.value.pauses.some((p) => p.cueId === cueId);
  if (placed) {
    return err(
      "E_STATE_ILLEGAL_TRANSITION",
      "This cue is placed. A shorter version is offered only for a cue that does not fit.",
    );
  }
  const used = cues.filter((c) => c.replacesCueId === cueId).length;
  if (used >= MAX_SHORTENED_DRAFTS) {
    return err(
      "E_CAP_EXCEEDED",
      `A cue can have at most ${MAX_SHORTENED_DRAFTS} shortened drafts.`,
    );
  }
  // Claim before the critic/Polly call so concurrent identical requests share one paid call
  // (BUG-006). Without a caller key, the current draft count identifies the cue state: two
  // requests that both observed `used` drafts cannot each create a third (A-08).
  const scope = idempotencyScope(
    projectId,
    session.id,
    "shorten",
    cueId,
    idempotencyKey ?? `drafts-${used}`,
  );
  const expiresAt = new Date(deps.now.getTime() + IDEMPOTENCY_WINDOW_MS).toISOString();
  const prior = await deps.repo.getIdempotency(scope);
  if (isReplayable(prior, deps.now.getTime())) return ok(prior.response as StoredCue);
  const acquired = await acquireIdempotency(deps.repo, scope, expiresAt, deps.now.getTime());
  if (acquired.kind === "replay") return ok(acquired.response as StoredCue);
  if (acquired.kind === "busy") {
    return err("E_RATE_LIMITED", "A matching request is in progress. Try again shortly.");
  }
  const abort = <T>(result: T): Promise<T> => releaseOnFailure(deps.repo, scope, result);

  const gate = await claimGeneration({
    repo: deps.repo,
    session,
    now: deps.now,
    cap: deps.cap,
  });
  if (!gate.ok) return abort(gate);

  const reply = await deps.worker.call({ kind: "shorten", projectId, cueId });
  if (!reply.ok) return abort(reply);
  const draft = reply.value as Partial<StoredCue> | null;
  if (
    typeof draft !== "object" ||
    draft === null ||
    typeof draft.id !== "string" ||
    draft.replacesCueId !== cueId ||
    draft.status !== "draft"
  ) {
    return abort(err("E_VISION_UNAVAILABLE", "The worker did not return the shorter draft."));
  }
  if (!(await deps.repo.finalizeIdempotency(scope, completedIdempotency(draft, expiresAt)))) {
    const done = await deps.repo.getIdempotency(scope);
    if (isReplayable(done, deps.now.getTime())) return ok(done.response as StoredCue);
    return abort(err("E_INTERNAL", "The shorten claim was completed elsewhere."));
  }
  return ok(draft as StoredCue);
}

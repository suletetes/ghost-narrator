import type { BoothRepository, IdempotencyRecord } from "./repository/types";

/**
 * Shared two-phase idempotency for writes that spend money or change state (BUG-005, BUG-006).
 *
 * A request first claims a scope with a `pending` marker and no response. The response is written
 * only after the business write succeeds, in the same transaction when the repository supports it.
 * A pending marker is never a replayable success, so a failed write cannot leave a "saved" response
 * behind. The claim is taken before the paid work, so two concurrent duplicates do not both reach
 * the worker or the Polly call (BUG-006).
 */

export type IdempotencyAcquire =
  { kind: "claim" } | { kind: "replay"; response: unknown } | { kind: "busy" };

/** The marker stored by a claim: it holds no replayable response. */
export function pendingIdempotency(expiresAt: string): IdempotencyRecord {
  return { pending: true, expiresAt };
}

/** The record written once the operation committed. */
export function completedIdempotency(response: unknown, expiresAt: string): IdempotencyRecord {
  return { response, expiresAt };
}

/** True only for a completed, unexpired record whose response may be replayed. */
export function isReplayable(
  record: IdempotencyRecord | null,
  nowMs: number,
): record is IdempotencyRecord & { response: unknown } {
  return (
    record !== null &&
    record.pending !== true &&
    record.response !== undefined &&
    Date.parse(record.expiresAt) > nowMs
  );
}

/**
 * How long a pending claim lives. It must outlast the longest route (300 s, `maxDuration`) plus the
 * worker call, otherwise a live request that is still working can be taken over and both requests
 * issue a paid call (audit finding 2). The short response TTL is applied only when the result is
 * finalized, so a completed response still expires with the links it holds.
 */
export const PENDING_CLAIM_MS = 15 * 60 * 1000;

function pendingClaimExpiry(nowMs: number): string {
  return new Date(nowMs + PENDING_CLAIM_MS).toISOString();
}

/** Scopes carry an explicit project marker so MemoryRepository can purge them on project delete. */
export function idempotencyScope(projectId: string, sessionId: string, ...parts: string[]): string {
  return `${sessionId}|p:${projectId}|${parts.join("|")}`;
}

const WAIT_FOR_CLAIM_MS = 2_000;
const CLAIM_POLL_MS = 5;

/**
 * Atomically claim `scope`, returning either the claim, a completed response to replay, or `busy`.
 *
 * A completed, unexpired record is replayed without doing the work again. A pending claim belongs
 * to a concurrent identical request; we wait briefly for it to commit and replay that response
 * instead of spending the cap twice. An expired record is not a claim and is taken over with a
 * compare-and-swap on the exact record we read, so two takers cannot both start the work.
 */
export async function acquireIdempotency(
  repo: BoothRepository,
  scope: string,
  nowMs: number,
): Promise<IdempotencyAcquire> {
  const claimExpiry = pendingClaimExpiry(nowMs);
  const stored = await repo.claimIdempotency(scope, pendingIdempotency(claimExpiry));
  if (stored === null) return { kind: "claim" };
  if (isReplayable(stored, nowMs)) return { kind: "replay", response: stored.response };
  if (Date.parse(stored.expiresAt) <= nowMs) {
    // An expired claim is not a claim, but only one taker may replace the record it read.
    if (!(await repo.takeoverIdempotency(scope, stored, pendingIdempotency(claimExpiry)))) {
      const current = await repo.getIdempotency(scope);
      if (isReplayable(current, nowMs)) return { kind: "replay", response: current.response };
      return { kind: "busy" };
    }
    return { kind: "claim" };
  }

  const deadline = Date.now() + WAIT_FOR_CLAIM_MS;
  let current = stored;
  while (current.pending === true && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, CLAIM_POLL_MS));
    const next = await repo.getIdempotency(scope);
    if (next === null) {
      // The owner failed and released the claim; claimIdempotency is atomic here.
      const retry = await repo.claimIdempotency(scope, pendingIdempotency(claimExpiry));
      if (retry === null) return { kind: "claim" };
      current = retry;
      continue;
    }
    current = next;
  }
  if (isReplayable(current, nowMs)) return { kind: "replay", response: current.response };
  return { kind: "busy" };
}

/** Release a claim after a failure so a retry with the same key is possible. */
export async function releaseOnFailure<T>(
  repo: BoothRepository,
  scope: string,
  result: T,
): Promise<T> {
  await repo.releaseIdempotency(scope);
  return result;
}

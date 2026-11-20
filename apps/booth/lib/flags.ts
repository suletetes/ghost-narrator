import { randomUUID } from "node:crypto";
import type { Result, Session } from "@ghost-narrator/core";
import { authorizeFlag, err, ok } from "@ghost-narrator/core";
import type { BoothRepository, FlagRecord } from "./repository/types";
import {
  acquireIdempotency,
  completedIdempotency,
  idempotencyScope,
  isReplayable,
  releaseOnFailure,
} from "./idempotency";
import { auditActorLabel } from "./session";
import { WRITES_PER_MINUTE, IDEMPOTENCY_WINDOW_MS } from "./transition";

/**
 * Flag a cue for review (REQ-STU-011, REQ-STU-017, Assumption A-02). The rules are in core
 * `authorizeFlag` (N-02): a visitor may flag an unowned published or demo project; a visitor on an
 * owned project and any non-owner describer get E_NOT_FOUND. A flag changes no cue status. A repeated
 * key returns the first flag.
 */
export async function flagCue(
  deps: { repo: BoothRepository; now: Date; newId?: () => string },
  session: Session,
  projectId: string,
  cueId: string,
  idempotencyKey: string,
): Promise<Result<{ decision: FlagRecord }>> {
  const { repo } = deps;
  const project = await repo.getProject(projectId);
  const auth = authorizeFlag(session, project);
  if (!auth.ok) return auth;
  if (
    !(await repo.claimCounter(
      `WRITE#${session.id}#${deps.now.toISOString().slice(0, 16)}`,
      WRITES_PER_MINUTE,
    ))
  ) {
    return err("E_RATE_LIMITED", "Too many requests. Wait a minute.");
  }
  const scope = idempotencyScope(projectId, session.id, cueId, "flag", idempotencyKey);
  const stored = await repo.getIdempotency(scope);
  if (isReplayable(stored, deps.now.getTime())) {
    return ok(stored.response as { decision: FlagRecord });
  }
  const cue = (await repo.listCues(projectId)).find((c) => c.id === cueId);
  if (!cue) return err("E_NOT_FOUND", "Cue not found.");
  const actor = auditActorLabel(session);
  if (!actor.ok) return actor;
  const flag: FlagRecord = {
    id: (deps.newId ?? randomUUID)(),
    cueId,
    action: "flag",
    actor: actor.value,
    at: deps.now.toISOString(),
    from: cue.status,
    to: cue.status,
  };
  const response = { decision: flag };
  const expiresAt = new Date(deps.now.getTime() + IDEMPOTENCY_WINDOW_MS).toISOString();
  const acquired = await acquireIdempotency(repo, scope, expiresAt, deps.now.getTime());
  if (acquired.kind === "replay") return ok(acquired.response as { decision: FlagRecord });
  if (acquired.kind === "busy") {
    return err("E_RATE_LIMITED", "A matching request is in progress. Try again shortly.");
  }
  try {
    await repo.appendFlag(projectId, flag);
  } catch (error) {
    await repo.releaseIdempotency(scope);
    throw error;
  }
  // The response is stored only after the flag exists, and only for the holder of the pending
  // claim. A failure in appendFlag leaves no replayable success (BUG-005).
  if (!(await repo.finalizeIdempotency(scope, completedIdempotency(response, expiresAt)))) {
    const done = await repo.getIdempotency(scope);
    if (isReplayable(done, deps.now.getTime()))
      return ok(done.response as { decision: FlagRecord });
    return releaseOnFailure(
      repo,
      scope,
      err("E_INTERNAL", "The flag claim was completed elsewhere."),
    );
  }
  return ok(response);
}

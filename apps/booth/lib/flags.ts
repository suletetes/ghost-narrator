import { randomUUID } from "node:crypto";
import type { Result, Session } from "@ghost-narrator/core";
import { authorizeFlag, err, ok } from "@ghost-narrator/core";
import type { BoothRepository, FlagRecord } from "./repository/types";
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
  const scope = `${session.id}|${cueId}|flag|${idempotencyKey}`;
  const stored = await repo.getIdempotency(scope);
  if (stored && Date.parse(stored.expiresAt) > deps.now.getTime()) {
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
  const record = {
    response,
    expiresAt: new Date(deps.now.getTime() + IDEMPOTENCY_WINDOW_MS).toISOString(),
  };
  // O1: claim the scope atomically before appending the flag, so two concurrent identical requests
  // cannot both leave a flag. The loser returns the winner's stored response, an expired claim does
  // not block the append and is replaced by the write below.
  const claim = await repo.claimIdempotency(scope, record);
  if (claim !== null && Date.parse(claim.expiresAt) > deps.now.getTime()) {
    return ok(claim.response as { decision: FlagRecord });
  }
  await repo.appendFlag(projectId, flag);
  await repo.putIdempotency(scope, record);
  return ok(response);
}

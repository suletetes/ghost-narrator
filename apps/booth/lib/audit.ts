import type { Decision, Project, Result, Session } from "@ghost-narrator/core";
import { authorizeProject, err, ok } from "@ghost-narrator/core";
import type { BoothRepository, FlagRecord } from "./repository/types";

/**
 * One audit entry as a browser may see it. When redacted, free text (reject notes, previous text) is
 * removed and the actor keeps only its class (REQ-AUD-004).
 */
export interface AuditEntry {
  id: string;
  cueId: string;
  action: string;
  actor: string;
  at: string;
  from?: string;
  to?: string;
  note?: string;
  previousText?: string;
}

/**
 * Whether this read gets redacted fields (REQ-AUD-004, N-13). A visitor sees redacted fields. Any read of
 * a published or demo project (no owner) is redacted, whatever the session. The JSON download is always
 * redacted. Only the owning describer reading in the studio sees the full text.
 */
export function isRedacted(session: Session, project: Project, format: "view" | "json"): boolean {
  if (format === "json") return true;
  if (project.ownerSessionId === undefined) return true;
  return session.class !== "describer" || project.ownerSessionId !== session.id;
}

/**
 * The actor as a redacted read shows it: the class (`describer`, `visitor` or `system`), without the
 * hash after the colon (REQ-AUD-004). A full read keeps the label as stored.
 */
export function redactedActor(actor: string): string {
  return actor.split(":")[0] ?? actor;
}

function toEntry(d: Decision, redacted: boolean): AuditEntry {
  const entry: AuditEntry = {
    id: d.id,
    cueId: d.cueId,
    action: d.action,
    actor: redacted ? redactedActor(d.actor) : d.actor,
    at: d.at,
    from: d.from,
    to: d.to,
  };
  if (!redacted) {
    if (d.note !== undefined) entry.note = d.note;
    if (d.previousText !== undefined) entry.previousText = d.previousText;
  }
  return entry;
}

function flagEntry(f: FlagRecord, redacted: boolean): AuditEntry {
  return {
    id: f.id,
    cueId: f.cueId,
    action: f.action,
    actor: redacted ? redactedActor(f.actor) : f.actor,
    at: f.at,
    from: f.from,
    to: f.to,
  };
}

/**
 * The decision history of a project in the order recorded, with flags (REQ-AUD-001, REQ-AUD-005).
 * Non-owners get E_NOT_FOUND for a project that has an owner. The audit is read-only and append only.
 */
export async function readAudit(
  deps: { repo: BoothRepository },
  session: Session,
  projectId: string,
  format: "view" | "json",
): Promise<Result<{ decisions: AuditEntry[] }>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "read");
  if (!auth.ok) return auth;
  const redacted = isRedacted(session, auth.value, format);
  const decisions = await deps.repo.listDecisions(projectId);
  const flags = await deps.repo.listFlags(projectId);
  const entries = [
    ...decisions.map((d) => toEntry(d, redacted)),
    ...flags.map((f) => flagEntry(f, redacted)),
  ];
  entries.sort((a, b) =>
    a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  return ok({ decisions: entries });
}

export function auditFormat(raw: string | null): Result<"view" | "json"> {
  if (raw === null || raw === "") return ok("view");
  if (raw === "json") return ok("json");
  return err("E_VALIDATION", "format must be json, or left out.");
}

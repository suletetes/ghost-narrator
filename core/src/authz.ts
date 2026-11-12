import type { Project } from "./index";
import { err, ok } from "./result";
import type { Result } from "./result";

/** Visitor sessions are anonymous. A describer session presented the invite code (design 9.1). */
export type SessionClass = "visitor" | "describer";

export interface Session {
  /** Random session id. It is the only owner proof in the hackathon build. */
  id: string;
  class: SessionClass;
}

/** Compare an invite code in time that depends only on the expected length. Empty codes never match. */
export function verifyInvite(provided: unknown, expected: string): boolean {
  if (typeof provided !== "string" || expected === "") return false;
  let diff = provided.length ^ expected.length;
  for (let i = 0; i < expected.length; i++) {
    diff |= (provided.charCodeAt(i % Math.max(provided.length, 1)) || 0) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Audit actor label such as `describer:ab12cd`: the session class and a short, non-cryptographic
 * hash of the session id, so the raw id is not written to the audit log (REQ-SEC-017).
 */
export function actorLabel(session: Session): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < session.id.length; i++) {
    h = Math.imul(h ^ session.id.charCodeAt(i), 0x01000193);
  }
  return `${session.class}:${(h >>> 0).toString(16).padStart(8, "0").slice(0, 6)}`;
}

/**
 * Object level authorization for routes that take a project id (design 9.1).
 * Reads: the owner, or anyone for a project with no owner (published, demo).
 * Mutations: a describer session that owns the project. Published projects are read-only.
 * A non-owner gets `E_NOT_FOUND`, so a project's existence is not revealed.
 */
export function authorizeProject(
  session: Session,
  project: Project | null,
  access: "read" | "mutate",
): Result<Project> {
  const notFound = () => err<Project>("E_NOT_FOUND", "Project not found.");
  if (!project) return notFound();
  const owned = project.ownerSessionId !== undefined;
  if (access === "read") {
    return !owned || project.ownerSessionId === session.id ? ok(project) : notFound();
  }
  if (session.class !== "describer") {
    return err("E_AUTH_INVITE", "A describer session is required for this action.");
  }
  return owned && project.ownerSessionId === session.id ? ok(project) : notFound();
}

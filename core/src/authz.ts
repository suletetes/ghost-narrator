import type { Project } from "./index";
import { err, ok } from "./result";
import type { Result } from "./result";

/** Visitor sessions are anonymous. A describer session presented the invite code (design 9.1). */
export type SessionClass = "visitor" | "describer";

export interface Session {
  /** Random session id. It is the only owner proof in the hackathon build. */
  id: string;
  class: SessionClass;
  /**
   * Trusted client address, derived by the server from the request for rate limiting (BUG-012).
   * Never taken from a client-supplied forwarded header directly. Absent on sessions built in
   * tests or from stored records that predate the field.
   */
  address?: string;
}

/**
 * Compare an invite code over UTF-8 bytes. Both arrays are read to the same length and the length
 * difference is folded into the XOR, so there is no early return on length. Empty codes never match.
 */
export function verifyInvite(provided: unknown, expected: string): boolean {
  if (typeof provided !== "string" || expected === "") return false;
  const encoder = new TextEncoder();
  const a = encoder.encode(provided);
  const b = encoder.encode(expected);
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

/** Accepts `describer:` or `visitor:` plus six lower-case hex characters, or `system` (N-01). */
export function validateActorLabel(label: unknown): Result<string> {
  if (
    typeof label === "string" &&
    (label === "system" || /^(describer|visitor):[0-9a-f]{6}$/.test(label))
  ) {
    return ok(label);
  }
  return err("E_VALIDATION", "Actor label must be describer:<6 hex>, visitor:<6 hex> or system.");
}

/** Route classes from the route matrix in ghost-narrator design 9.1. */
export type RouteClass = "read" | "create" | "analyze" | "cancel" | "owner-write" | "flag";

/** Route classes a session may reach. Ownership is still checked per project by the other functions. */
export function allowedRoutes(session: Session): RouteClass[] {
  if (session.class === "visitor") return ["read", "flag"];
  return ["read", "create", "analyze", "cancel", "owner-write", "flag"];
}

/**
 * Flag rule (N-02, design 9.1). A visitor may flag an unowned published or demo project. A visitor
 * on an owned project gets `E_NOT_FOUND`. The owning describer may flag its project. Any other
 * describer, including one on a published project, gets `E_NOT_FOUND`.
 */
export function authorizeFlag(session: Session, project: Project | null): Result<Project> {
  const notFound = () => err<Project>("E_NOT_FOUND", "Project not found.");
  if (!project) return notFound();
  const owned = project.ownerSessionId !== undefined;
  if (session.class === "visitor") {
    return owned ? notFound() : ok(project);
  }
  return owned && project.ownerSessionId === session.id ? ok(project) : notFound();
}

/**
 * Audit actor label such as `describer:ab12cd`. Booth passes the six hex characters that it
 * computes as the first six of the SHA-256 hash of the session id, so the raw id is not written to
 * the audit log (REQ-SEC-017, REQ-AUD-001). Core hashes nothing (AC-AUTH-1).
 */
export function actorLabel(sessionClass: SessionClass, sessionHash: string): Result<string> {
  return validateActorLabel(`${sessionClass}:${sessionHash}`);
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
  // Session class is checked first, before existence (design 9.1, check order step 1).
  if (access === "mutate" && session.class !== "describer") {
    return err("E_AUTH_INVITE", "A describer session is required for this action.");
  }
  if (!project) return notFound();
  const owned = project.ownerSessionId !== undefined;
  if (access === "read") {
    return !owned || project.ownerSessionId === session.id ? ok(project) : notFound();
  }
  return owned && project.ownerSessionId === session.id ? ok(project) : notFound();
}

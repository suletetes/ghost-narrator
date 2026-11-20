import { createHash, randomBytes } from "node:crypto";
import type { Session } from "@ghost-narrator/core";
import { actorLabel, err, ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { clientAddress } from "./invite";
import { MOCK_SESSION, isLocalRequest, mockEnabled, mockReady } from "./mock";
import type { BoothRepository, SessionRecord } from "./repository/types";

/**
 * Cookie that holds the random session token. Its value is never stored, only its SHA-256. The
 * `__Host-` prefix makes the browser refuse it unless it is Secure, has `Path=/` and no Domain, so
 * no subdomain can set or overwrite it.
 */
export const SESSION_COOKIE = "__Host-gn_session";

/** A visitor session lasts 30 days (REQ-SEC-025, Assumption A-21). */
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** 32 random bytes, base64url without padding (43 characters). */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 in lowercase hex. This is the session id the server stores and the owner check compares. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Audit actor label: the session class and the first six hex characters of the SHA-256 hash of the
 * session id (REQ-AUD-001). Core checks the format. Booth computes the hash (AC-AUTH-1).
 */
export function auditActorLabel(session: Session): Result<string> {
  const digest = createHash("sha256").update(session.id, "utf8").digest("hex");
  return actorLabel(session.class, digest.slice(0, 6));
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

/** The Set-Cookie value for a session token. */
export function sessionCookie(token: string): string {
  return [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
  ].join("; ");
}

export interface ResolvedSession {
  session: Session;
  /** Set when a new visitor session was created, so the response sends its cookie. */
  newToken: string | null;
  /** The key of the stored record (the hash of this request's token). Null when nothing is stored. */
  recordKey?: string | null;
}

/**
 * Find the session for this request. A valid cookie for a live session returns that session. A
 * missing, malformed or expired cookie starts a new visitor session with a new token. With
 * `persist: false` (GET and HEAD) that new visitor session is not stored and no cookie is set. An expired
 * record and its cookie end together after 30 days, so no owned project is lost early.
 */
export async function resolveSession(
  request: Request,
  repo: BoothRepository,
  now: Date,
  options: { persist?: boolean } = {},
): Promise<Result<ResolvedSession>> {
  if (mockEnabled()) {
    await mockReady();
    // A dev server reached from another machine hands out a visitor, not the mock describer.
    const session: Session = isLocalRequest(request)
      ? MOCK_SESSION
      : { id: "mock-remote-visitor", class: "visitor" };
    return ok({ session, newToken: null });
  }
  // Trusted address for the per-address generation cap (BUG-012). Derived here, server-side, from
  // the same header policy the invite/export limits use; never accepted from a client field.
  const address = clientAddress(request);
  const token = readCookie(request, SESSION_COOKIE);
  if (token !== null && TOKEN_PATTERN.test(token)) {
    const idHash = hashSessionToken(token);
    const record = await repo.getSession(idHash);
    if (record && Date.parse(record.expiresAt) > now.getTime()) {
      return ok({
        session: { id: record.sessionId ?? idHash, class: record.class, address },
        newToken: null,
        recordKey: idHash,
      });
    }
    if (record && record.class === "describer") {
      return err(
        "E_SESSION_EXPIRED",
        "Your session has expired. Sign in again with the invite code.",
      );
    }
  }
  const fresh = newSessionToken();
  const idHash = hashSessionToken(fresh);
  // A read with no session needs none stored. Reads stay free of writes, so a crawler cannot grow
  // the table. The visitor gets a stored session and its cookie on its first write.
  if (options.persist === false) {
    return ok({ session: { id: idHash, class: "visitor", address }, newToken: null });
  }
  const record: SessionRecord = {
    idHash,
    class: "visitor",
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000).toISOString(),
  };
  await repo.putSession(record);
  return ok({
    session: { id: idHash, class: "visitor", address },
    newToken: fresh,
    recordKey: idHash,
  });
}

/**
 * Mark the session as a describer after the invite code was accepted (REQ-SEC-025). The session
 * id and its owned projects do not change. `recordKey` is the stored record's key, which differs
 * from the id after a token rotation.
 */
export async function markDescriber(
  repo: BoothRepository,
  session: Session,
  recordKey: string = session.id,
): Promise<Result<Session>> {
  const record = await repo.getSession(recordKey);
  if (!record)
    return err("E_SESSION_EXPIRED", "Your session is no longer available. Reload the page.");
  await repo.putSession({ ...record, class: "describer" });
  return ok({ ...session, id: session.id, class: "describer" });
}

/**
 * Gives the stored session a new token and returns it. The session id, the class, the expiry and the
 * owned projects stay. The old token stops working: its record expires now and drops to visitor, so
 * a request with it starts a fresh visitor session. Called after a promotion, so a token seen before
 * the invite code was entered never carries describer rights.
 */
export async function rotateSessionToken(
  repo: BoothRepository,
  recordKey: string,
  now: Date,
): Promise<Result<string>> {
  const record = await repo.getSession(recordKey);
  if (!record || Date.parse(record.expiresAt) <= now.getTime()) {
    return err("E_SESSION_EXPIRED", "Your session is no longer available. Reload the page.");
  }
  const token = newSessionToken();
  const newRecord: SessionRecord = {
    ...record,
    idHash: hashSessionToken(token),
    sessionId: record.sessionId ?? record.idHash,
  };
  const expiredRecord: SessionRecord = {
    ...record,
    class: "visitor",
    expiresAt: now.toISOString(),
  };
  // One atomic swap: the old describer token dies at the same instant the new one is created (F11).
  if (!(await repo.rotateSessionToken(recordKey, record, newRecord, expiredRecord))) {
    return err("E_SESSION_EXPIRED", "Your session is no longer available. Reload the page.");
  }
  return ok(token);
}

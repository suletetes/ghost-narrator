import type { Session } from "@ghost-narrator/core";
import { err, ok } from "@ghost-narrator/core";
import type { ErrorCode, Result } from "@ghost-narrator/core";
import { errorResponse, newCorrelationId } from "./http";
import { RETRY_AFTER_SECONDS } from "./limits";
import { getRepository } from "./repository";
import type { BoothRepository } from "./repository/types";
import { resolveSession, sessionCookie } from "./session";
import { getStorage } from "./storage";
import type { ObjectStorage } from "./storage";
import { WRITES_PER_MINUTE } from "./transition";

export interface RouteContext {
  repo: BoothRepository;
  storage: ObjectStorage;
  session: Session;
  now: Date;
  correlationId: string;
  /** Adds the session cookie to a response when this request started a visitor session. */
  finish(response: Response): Response;
}

export interface RouteDeps {
  repo?: BoothRepository;
  storage?: ObjectStorage;
  now?: Date;
}

/**
 * Resolve the session and the stores for one request. Every route calls this first, so every
 * response carries a correlation id and the session cookie is set in one place.
 */
export async function openRoute(
  request: Request,
  deps: RouteDeps = {},
): Promise<Result<RouteContext>> {
  const repo = deps.repo ?? getRepository();
  // Storage is made on first use, so a route that never touches S3 works without S3_BUCKET.
  let storage = deps.storage;
  const now = deps.now ?? new Date();
  const correlationId = newCorrelationId();
  const resolved = await resolveSession(request, repo, now, {
    persist: request.method !== "GET" && request.method !== "HEAD",
  });
  if (!resolved.ok) return err(resolved.error.code, resolved.error.message);
  const newToken = resolved.value.newToken;
  return ok({
    repo,
    get storage(): ObjectStorage {
      storage ??= getStorage();
      return storage;
    },
    session: resolved.value.session,
    now,
    correlationId,
    finish(response: Response): Response {
      if (newToken !== null) response.headers.append("Set-Cookie", sessionCookie(newToken));
      return response;
    },
  });
}

/** The error response for a failed result, with the request's correlation id. */
export function fail(
  failure: { error: { code: ErrorCode; message: string } },
  correlationId: string,
): Response {
  return errorResponse(failure.error.code, failure.error.message, correlationId);
}

/**
 * The per-session write limit (REQ-SEC-024, booth design 6.3) for a write route whose library code
 * does not count writes itself. Each call takes one slot of the current minute. Returns the 429 response
 * when the session is over the limit, and null when the write may go on.
 */
export async function refuseOverWriteLimit(
  repo: BoothRepository,
  session: Session,
  now: Date,
  correlationId: string,
): Promise<Response | null> {
  const minute = now.toISOString().slice(0, 16);
  if (await repo.claimCounter(`WRITE#${session.id}#${minute}`, WRITES_PER_MINUTE)) return null;
  const response = fail(
    { error: { code: "E_RATE_LIMITED", message: "Too many requests. Wait a minute." } },
    correlationId,
  );
  response.headers.set("Retry-After", String(RETRY_AFTER_SECONDS));
  return response;
}

/** Refuse a write from a visitor before any body is read (ghost-narrator design 9.1, check order 1). */
export function requireDescriber(session: Session, correlationId: string): Response | null {
  if (session.class === "describer") return null;
  return fail(
    { error: { code: "E_AUTH_INVITE", message: "Enter the invite code to make changes." } },
    correlationId,
  );
}

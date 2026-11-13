import type { Session } from "@ghost-narrator/core";
import { err, ok } from "@ghost-narrator/core";
import type { ErrorCode, Result } from "@ghost-narrator/core";
import { errorResponse, newCorrelationId } from "./http";
import { getRepository } from "./repository";
import type { BoothRepository } from "./repository/types";
import { resolveSession, sessionCookie } from "./session";
import { getStorage } from "./storage";
import type { ObjectStorage } from "./storage";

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
  const storage = deps.storage ?? getStorage();
  const now = deps.now ?? new Date();
  const correlationId = newCorrelationId();
  const resolved = await resolveSession(request, repo, now);
  if (!resolved.ok) return err(resolved.error.code, resolved.error.message);
  const newToken = resolved.value.newToken;
  return ok({
    repo,
    storage,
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

/** Refuse a write from a visitor before any body is read (ghost-narrator design 9.1, check order 1). */
export function requireDescriber(session: Session, correlationId: string): Response | null {
  if (session.class === "describer") return null;
  return fail(
    { error: { code: "E_AUTH_INVITE", message: "Enter the invite code to make changes." } },
    correlationId,
  );
}

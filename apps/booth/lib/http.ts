import { z } from "zod";
import { err, ok } from "@ghost-narrator/core";
import type { ErrorCode, Result } from "@ghost-narrator/core";

/** HTTP status for each umbrella error code (booth design 6). */
export const STATUS_BY_CODE: Record<ErrorCode, number> = {
  E_VALIDATION: 400,
  E_INGEST_TOO_LARGE: 422,
  E_INGEST_UNSUPPORTED: 422,
  E_FFMPEG: 502,
  E_VISION_UNAVAILABLE: 502,
  E_VISION_INVALID: 502,
  E_POLLY: 502,
  E_STATE_ILLEGAL_TRANSITION: 409,
  E_EXPORT_BLOCKED: 409,
  E_AUTH_INVITE: 401,
  E_CAP_EXCEEDED: 429,
  E_NOT_FOUND: 404,
  E_MEASURE_STALE: 409,
  E_PAUSE_DOES_NOT_FIT: 409,
  E_VERSION_CONFLICT: 409,
  E_SESSION_EXPIRED: 401,
  E_AUDIO_UNAVAILABLE: 503,
  E_RATE_LIMITED: 429,
  E_RUN_TIMEOUT: 502,
};

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; correlationId: string };
}

/** A short random id that ties a failed response to its log line. */
export function newCorrelationId(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * The error response every route returns on failure (booth design 6). It never includes a stack
 * trace, an internal path or an upstream error text. `message` is written for the user.
 */
export function errorResponse(
  code: ErrorCode,
  message: string,
  correlationId: string = newCorrelationId(),
): Response {
  const body: ApiErrorBody = { error: { code, message, correlationId } };
  return Response.json(body, {
    status: STATUS_BY_CODE[code] ?? 500,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Map a failed core result to its HTTP response. */
export function failureResponse(
  failure: { error: { code: ErrorCode; message: string } },
  correlationId?: string,
): Response {
  return errorResponse(failure.error.code, failure.error.message, correlationId);
}

/**
 * Read a JSON body with a byte bound and validate it with zod (booth design 6.2, REQ-SEC-005).
 * An empty body is treated as `{}`. The bound is checked on the declared length and again on the
 * bytes actually read, so a request without a length header cannot exceed it.
 */
export async function parseBody<T>(
  schema: z.ZodType<T>,
  request: Request,
  maxBytes: number,
): Promise<Result<T>> {
  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > maxBytes) {
    return err("E_VALIDATION", `Request body is larger than ${maxBytes} bytes.`);
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return err("E_VALIDATION", `Request body is larger than ${maxBytes} bytes.`);
  }
  let json: unknown = {};
  if (text.trim() !== "") {
    try {
      json = JSON.parse(text);
    } catch {
      return err("E_VALIDATION", "Request body is not valid JSON.");
    }
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const where = first && first.path.length > 0 ? first.path.join(".") : "body";
    return err("E_VALIDATION", `Field "${where}" is not valid.`);
  }
  return ok(parsed.data);
}

/** For routes that take no body (booth design 6.2). Any body returns `E_VALIDATION`. */
export async function requireEmptyBody(request: Request): Promise<Result<null>> {
  const text = await request.text();
  if (text.trim() !== "") return err("E_VALIDATION", "This route takes no request body.");
  return ok(null);
}

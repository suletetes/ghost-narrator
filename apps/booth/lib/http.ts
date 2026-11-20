import { z } from "zod";
import { err, ok } from "@ghost-narrator/core";
import type { ErrorCode, Result } from "@ghost-narrator/core";
import { RETRY_AFTER_SECONDS } from "./limits";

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
  E_INTERNAL: 500,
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
  const status = STATUS_BY_CODE[code] ?? 500;
  const response = Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
  // Every 429 carries Retry-After, whichever limit produced it (O4). A route may still override the
  // value with a more accurate one; this is the default so no cap error omits the header.
  if (status === 429 && !response.headers.has("Retry-After")) {
    response.headers.set("Retry-After", String(RETRY_AFTER_SECONDS));
  }
  // An expired session clears its cookie, so the next request starts a new visitor session instead
  // of failing again with the same cookie (audit, session lockout).
  if (code === "E_SESSION_EXPIRED") {
    response.headers.append(
      "Set-Cookie",
      "__Host-gn_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
    );
  }
  return response;
}

/**
 * Map a failed core result to its HTTP response. The correlation id is logged with the error code, so a
 * user who reports the id in the response body can be matched to the server log (O5). The message is
 * deliberately not logged: it is written for the user and can name a field of their input.
 */
export function failureResponse(
  failure: { error: { code: ErrorCode; message: string } },
  correlationId?: string,
): Response {
  const id = correlationId ?? newCorrelationId();
  console.warn(`result failure ${id}: ${failure.error.code}`);
  return errorResponse(failure.error.code, failure.error.message, id);
}

/**
 * Read a JSON body with a byte bound and validate it with zod (booth design 6.2, REQ-SEC-005).
 * An empty body is treated as `{}`. The bound is checked on the declared length and again on the
 * bytes actually read, so a request without a length header cannot exceed it.
 */
/**
 * Reads the request body as text. Reading stops as soon as the body passes `maxBytes`, and the rest
 * of the body is not read, so a request without a length header cannot make the server buffer more
 * than the bound (REQ-SEC-005).
 */
export async function readBounded(request: Request, maxBytes: number): Promise<Result<string>> {
  const tooLarge = err<string>("E_VALIDATION", `Request body is larger than ${maxBytes} bytes.`);
  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > maxBytes) return tooLarge;
  if (request.body === null) return ok("");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return tooLarge;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return ok(new TextDecoder().decode(bytes));
}

export async function parseBody<T>(
  schema: z.ZodType<T>,
  request: Request,
  maxBytes: number,
): Promise<Result<T>> {
  const read = await readBounded(request, maxBytes);
  if (!read.ok) return err("E_VALIDATION", read.error.message);
  const text = read.value;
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
  // A bound of 0 refuses the first byte of any body, so this never buffers a body.
  const read = await readBounded(request, 0);
  if (!read.ok || read.value.trim() !== "") {
    return err("E_VALIDATION", "This route takes no request body.");
  }
  return ok(null);
}

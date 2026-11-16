/** Error codes from the umbrella design section 8. */
export type ErrorCode =
  | "E_VALIDATION"
  | "E_INGEST_TOO_LARGE"
  | "E_INGEST_UNSUPPORTED"
  | "E_FFMPEG"
  | "E_VISION_UNAVAILABLE"
  | "E_VISION_INVALID"
  | "E_POLLY"
  | "E_STATE_ILLEGAL_TRANSITION"
  | "E_EXPORT_BLOCKED"
  | "E_AUTH_INVITE"
  | "E_CAP_EXCEEDED"
  | "E_NOT_FOUND"
  | "E_MEASURE_STALE"
  | "E_PAUSE_DOES_NOT_FIT"
  | "E_VERSION_CONFLICT"
  | "E_SESSION_EXPIRED"
  | "E_AUDIO_UNAVAILABLE"
  | "E_RATE_LIMITED"
  | "E_RUN_TIMEOUT"
  | "E_INTERNAL";

export interface CoreError {
  code: ErrorCode;
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: CoreError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<T = never>(code: ErrorCode, message: string): Result<T> {
  return { ok: false, error: { code, message } };
}

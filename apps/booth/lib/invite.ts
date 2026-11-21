/** Shortest INVITE_CODE the server accepts. A shorter code turns invites off (audit finding 5). */
export const INVITE_CODE_MIN_CHARS = 16;

/** Invite attempts per client address per minute, and in total per hour. */
export const INVITE_ATTEMPTS_PER_ADDRESS_MINUTE = 10;
export const INVITE_ATTEMPTS_PER_HOUR = 300;

/**
 * The client address used only as a counter key (never stored on its own or logged).
 *
 * Trust boundary (BUG-008, audit finding 3): only a value the edge platform itself overwrites is
 * trusted. `x-vercel-forwarded-for` is read only when `VERCEL` is set; on any other host it is an
 * ordinary client header that a caller can rotate to reset a per-address bucket. The
 * platform-populated `request.ip` is accepted where a host provides it. `x-forwarded-for` and
 * `x-real-ip` are deliberately ignored. Where no trusted value exists the caller falls back to a
 * single shared "unknown" bucket, so the global counters still bound the total.
 */
export function clientAddress(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string {
  const platform = (request as Request & { ip?: string | undefined }).ip?.trim();
  const onVercel = (env.VERCEL ?? "").trim() !== "";
  const forwarded = onVercel
    ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    : undefined;
  const address = forwarded || platform || "unknown";
  return address.slice(0, 64).replace(/[^0-9A-Za-z.:-]/g, "_");
}

/** The counters one invite attempt takes, checked in order. */
export function inviteAttemptKeys(
  request: Request,
  now: Date,
  env: Record<string, string | undefined> = process.env,
): Array<{ key: string; limit: number }> {
  const minute = now.toISOString().slice(0, 16);
  const hour = now.toISOString().slice(0, 13);
  return [
    {
      key: `INVITE#addr#${clientAddress(request, env)}#${minute}`,
      limit: INVITE_ATTEMPTS_PER_ADDRESS_MINUTE,
    },
    { key: `INVITE#all#${hour}`, limit: INVITE_ATTEMPTS_PER_HOUR },
  ];
}

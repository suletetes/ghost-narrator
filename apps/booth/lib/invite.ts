/** Shortest INVITE_CODE the server accepts. A shorter code turns invites off (audit finding 5). */
export const INVITE_CODE_MIN_CHARS = 16;

/** Invite attempts per client address per minute, and in total per hour. */
export const INVITE_ATTEMPTS_PER_ADDRESS_MINUTE = 10;
export const INVITE_ATTEMPTS_PER_HOUR = 300;

/**
 * The client address used only as a counter key (never stored on its own or logged).
 *
 * Trust boundary (BUG-008): only a value the edge platform itself overwrites is trusted.
 * `x-vercel-forwarded-for` is set by Vercel; the platform-populated `request.ip` is accepted where a
 * host provides it. `x-forwarded-for` and `x-real-ip` are deliberately ignored: on a bare host they
 * are ordinary client headers and can be rotated to reset a per-address bucket. Where no trusted
 * value exists the caller falls back to a single shared "unknown" bucket, so the global counters
 * still bound the total.
 */
export function clientAddress(request: Request): string {
  const platform = (request as Request & { ip?: string | undefined }).ip?.trim();
  const forwarded = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const address = forwarded || platform || "unknown";
  return address.slice(0, 64).replace(/[^0-9A-Za-z.:-]/g, "_");
}

/** The counters one invite attempt takes, checked in order. */
export function inviteAttemptKeys(
  request: Request,
  now: Date,
): Array<{ key: string; limit: number }> {
  const minute = now.toISOString().slice(0, 16);
  const hour = now.toISOString().slice(0, 13);
  return [
    {
      key: `INVITE#addr#${clientAddress(request)}#${minute}`,
      limit: INVITE_ATTEMPTS_PER_ADDRESS_MINUTE,
    },
    { key: `INVITE#all#${hour}`, limit: INVITE_ATTEMPTS_PER_HOUR },
  ];
}

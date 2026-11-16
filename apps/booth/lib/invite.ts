/** Shortest INVITE_CODE the server accepts. A shorter code turns invites off (audit finding 5). */
export const INVITE_CODE_MIN_CHARS = 16;

/** Invite attempts per client address per minute, and in total per hour. */
export const INVITE_ATTEMPTS_PER_ADDRESS_MINUTE = 10;
export const INVITE_ATTEMPTS_PER_HOUR = 300;

/**
 * The client address as the host reports it. Vercel sets x-forwarded-for, with the client first. The
 * value is only used as a counter key, never stored on its own or logged.
 */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = request.headers.get("x-real-ip")?.trim();
  const address = forwarded || real || "unknown";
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

/**
 * Codes that mean the page shows an old copy of the data. The page reloads, so the next try sends the
 * current version instead of failing again with the same one (audit finding 17).
 */
const STALE_CODES = ["E_VERSION_CONFLICT", "E_MEASURE_STALE"] as const;

/** True for a "CODE: message" text whose code means the data on the page is out of date. */
export function isStaleFailure(text: string): boolean {
  return STALE_CODES.some((code) => text.startsWith(`${code}:`));
}

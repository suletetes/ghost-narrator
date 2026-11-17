/**
 * Phrases that flag cue text for review (REQ-SEC-023, Assumption A-19). The studio and the worker
 * never act on the text, whether or not a phrase matches. The check lives in core so the worker
 * flags drafts and title-card readings with the same list the studio uses for edits.
 */
export const INSTRUCTION_PHRASES = [
  "ignore previous",
  "ignore all",
  "system prompt",
  "approve all",
  "reject all",
  "api key",
  "access key",
  "http://",
  "https://",
] as const;

/**
 * Format and invisible characters (zero-width space and joiners, word joiner, soft hyphen, the byte
 * order mark and bidi controls) that would hide a phrase from a plain substring check.
 */
const INVISIBLE =
  /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff]/gu;

/**
 * The comparison form of a text: NFKC (so full-width or styled letters match their plain form),
 * invisible characters removed, any run of whitespace as one space, lower case.
 */
export function comparableText(text: string): string {
  return text.normalize("NFKC").replace(INVISIBLE, "").replace(/\s+/gu, " ").toLowerCase();
}

/** Returns the listed phrases that the text contains, in list order. The text is not changed. */
export function instructionPhrasesIn(text: string): string[] {
  const comparable = comparableText(text);
  return INSTRUCTION_PHRASES.filter((phrase) => comparable.includes(phrase));
}

/** True when the text contains at least one listed phrase. */
export function isFlaggedForReview(text: string): boolean {
  return instructionPhrasesIn(text).length > 0;
}

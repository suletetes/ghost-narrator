/**
 * Phrases that flag cue text for review (REQ-SEC-023, Assumption A-19). Compared case-insensitively.
 * The studio never acts on the text, whether or not a phrase matches.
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

/** Returns the listed phrases that the text contains, in list order. The text is not changed. */
export function instructionPhrasesIn(text: string): string[] {
  const lower = text.toLowerCase();
  return INSTRUCTION_PHRASES.filter((phrase) => lower.includes(phrase));
}

/** True when the text contains at least one listed phrase. */
export function isFlaggedForReview(text: string): boolean {
  return instructionPhrasesIn(text).length > 0;
}

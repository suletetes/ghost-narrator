/**
 * The instruction phrase check (REQ-SEC-023, Assumption A-19). It lives in core, so the worker
 * flags drafts and title-card readings with the same list (core/src/instruction-text.ts).
 */
export {
  INSTRUCTION_PHRASES,
  comparableText,
  instructionPhrasesIn,
  isFlaggedForReview,
} from "@ghost-narrator/core";

import type { Millis, ReadAloud } from "./index";

/**
 * Time needed to read a title card aloud, in milliseconds. Words are runs of non-whitespace.
 * `wordsPerMinute` is the speaking rate (Assumption A-33, default 160).
 */
export function readingTimeMs(text: string, wordsPerMinute: number): Millis {
  if (!(wordsPerMinute > 0) || !Number.isFinite(wordsPerMinute)) {
    throw new RangeError("Speaking rate must be a positive number of words per minute.");
  }
  const words = text.split(/\s+/).filter((w) => w.length > 0).length;
  return Math.round((words * 60000) / wordsPerMinute);
}

/** Set `flagged` when the block's on-screen time is shorter than its reading time (REQ-TIT-008). */
export function flagCard(block: ReadAloud, readingMs: Millis): ReadAloud {
  return { ...block, flagged: block.end - block.start < readingMs };
}

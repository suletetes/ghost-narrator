import type { Result, Schedule } from "@ghost-narrator/core";

/** Speech spans per speech map (booth design 6.2: at most 500). */
export const SPEECH_SPAN_LIMIT = 500;

/** One span in the editor. `key` keeps its row stable while it is edited, and `id` is set once saved. */
export interface DraftSpan {
  key: string;
  id?: string | undefined;
  start: number;
  end: number;
}

/** Editor rows for saved spans. Each row uses the span id as its key. */
export function draftFrom(
  speech: ReadonlyArray<{ id: string; start: number; end: number }>,
): DraftSpan[] {
  return speech.map((s) => ({ key: s.id, id: s.id, start: s.start, end: s.end }));
}

/** A string that changes when any start or end changes. Used to tell whether a span was edited. */
export function timesKey(spans: ReadonlyArray<{ start: number; end: number }>): string {
  return JSON.stringify(spans.map((s) => [s.start, s.end]));
}

/** The first reason a draft cannot be saved, or null when it can be sent. */
export function draftProblem(spans: readonly DraftSpan[], durationMs: number): string | null {
  if (spans.length > SPEECH_SPAN_LIMIT) {
    return `A speech map has at most ${SPEECH_SPAN_LIMIT} spans.`;
  }
  for (const span of spans) {
    if (
      !Number.isInteger(span.start) ||
      !Number.isInteger(span.end) ||
      span.start < 0 ||
      span.end <= span.start
    ) {
      return "Each span needs a start of 0 or more and an end after its start, in whole milliseconds.";
    }
    if (span.end > durationMs) {
      return `Each span must end within the clip, at ${durationMs} ms or earlier.`;
    }
  }
  return null;
}

/** One line for the schedule: the counts, or the reason it cannot be shown. */
export function scheduleSummary(result: Result<Schedule>): string {
  if (!result.ok) return `Not scheduled. ${result.error.message}`;
  const { placed, unplaced, pauses } = result.value;
  return `${placed.length} placed, ${unplaced.length} not placed, ${pauses.length} pauses.`;
}

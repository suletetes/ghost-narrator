import type { Millis, SpeechSpan } from "./index";
import { err, ok, type Result } from "./result";

/** A speech span with the id that corrections refer to (ghost-narrator design 3.1). */
export interface IdentifiedSpeechSpan extends SpeechSpan {
  id: string;
}

/** One speech-map change requested by a describer (REQ-SPC-005). */
export interface SpeechCorrectionInput {
  /** Id of the audit record this change creates. */
  id: string;
  spanId: string;
  op: "add" | "remove" | "resize";
  /** Required for `add` and `resize`. Must not be given for `remove`. */
  span?: SpeechSpan;
  /** Server-derived actor label (REQ-AUD-001). */
  actor: string;
  /** ISO time of the change. */
  at: string;
}

/**
 * Audit record for one speech-map change (REQ-AUD-006). `before` is null for an add, because the
 * span did not exist. `after` is null for a remove.
 */
export interface SpeechCorrection {
  id: string;
  spanId: string;
  before: SpeechSpan | null;
  after: SpeechSpan | null;
  actor: string;
  at: string;
}

export interface SpeechCorrectionResult {
  spans: IdentifiedSpeechSpan[];
  records: SpeechCorrection[];
}

function isWholeMs(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

/**
 * Checks a full speech map: unique ids, whole milliseconds, each span inside `[0, durationMs)` with
 * start before end, sorted by start, and no span overlapping the one before it. Touching spans do
 * not overlap. Returns the first problem, or null.
 */
function problemIn(spans: readonly IdentifiedSpeechSpan[], durationMs: Millis): string | null {
  const ids = new Set<string>();
  let previous: IdentifiedSpeechSpan | undefined;
  for (const span of spans) {
    if (!isWholeMs(span.start) || !isWholeMs(span.end)) {
      return "Span times must be integer milliseconds.";
    }
    if (span.start >= span.end || span.end > durationMs) {
      return "Each span must start before it ends and lie inside the clip.";
    }
    if (ids.has(span.id)) return "Span ids must be unique.";
    ids.add(span.id);
    if (previous !== undefined) {
      if (span.start < previous.start) return "Spans must be sorted by start.";
      if (span.start < previous.end) return "Spans must not overlap.";
    }
    previous = span;
  }
  return null;
}

function sortedWith(
  spans: readonly IdentifiedSpeechSpan[],
  replacement: IdentifiedSpeechSpan | null,
  removeId: string,
): IdentifiedSpeechSpan[] {
  const kept = spans.filter((s) => s.id !== removeId);
  if (replacement) kept.push(replacement);
  return kept.sort((a, b) => a.start - b.start);
}

function applyOne(
  current: readonly IdentifiedSpeechSpan[],
  change: SpeechCorrectionInput,
  durationMs: Millis,
): Result<{ spans: IdentifiedSpeechSpan[]; record: SpeechCorrection }> {
  if (change.id.length === 0 || change.actor.length === 0 || change.at.length === 0) {
    return err("E_VALIDATION", "A correction needs an id, an actor and a time.");
  }
  const existing = current.find((s) => s.id === change.spanId);

  if (change.op === "add") {
    if (existing) return err("E_VALIDATION", "A span with this id already exists.");
    if (change.span === undefined) return err("E_VALIDATION", "An add needs a span.");
    const added = { id: change.spanId, start: change.span.start, end: change.span.end };
    const next = sortedWith(current, added, change.spanId);
    const problem = problemIn(next, durationMs);
    if (problem) return err("E_VALIDATION", problem);
    return ok({
      spans: next,
      record: {
        id: change.id,
        spanId: change.spanId,
        before: null,
        after: { start: added.start, end: added.end },
        actor: change.actor,
        at: change.at,
      },
    });
  }

  if (!existing) return err("E_NOT_FOUND", "No speech span has this id.");

  if (change.op === "remove") {
    if (change.span !== undefined) return err("E_VALIDATION", "A remove takes no span.");
    return ok({
      spans: sortedWith(current, null, change.spanId),
      record: {
        id: change.id,
        spanId: change.spanId,
        before: { start: existing.start, end: existing.end },
        after: null,
        actor: change.actor,
        at: change.at,
      },
    });
  }

  if (change.span === undefined) return err("E_VALIDATION", "A resize needs a span.");
  const resized = { id: change.spanId, start: change.span.start, end: change.span.end };
  const next = sortedWith(current, resized, change.spanId);
  const problem = problemIn(next, durationMs);
  if (problem) return err("E_VALIDATION", problem);
  return ok({
    spans: next,
    record: {
      id: change.id,
      spanId: change.spanId,
      before: { start: existing.start, end: existing.end },
      after: { start: resized.start, end: resized.end },
      actor: change.actor,
      at: change.at,
    },
  });
}

/**
 * Applies speech-map corrections in order and returns the new map with one audit record per change
 * (REQ-SPC-005, REQ-AUD-006). The input is not changed. A problem in any change returns an error
 * and no partial result. Times are integer milliseconds inside `[0, durationMs)`.
 */
export function applySpeechCorrections(
  spans: readonly IdentifiedSpeechSpan[],
  corrections: readonly SpeechCorrectionInput[],
  durationMs: Millis,
): Result<SpeechCorrectionResult> {
  const initial = problemIn(spans, durationMs);
  if (initial) return err("E_VALIDATION", initial);

  let current: IdentifiedSpeechSpan[] = spans.map((s) => ({ ...s }));
  const records: SpeechCorrection[] = [];
  for (const change of corrections) {
    const step = applyOne(current, change, durationMs);
    if (!step.ok) return step;
    current = step.value.spans;
    records.push(step.value.record);
  }
  return ok({ spans: current, records });
}

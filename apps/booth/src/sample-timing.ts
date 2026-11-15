import { deriveGaps, err, ok, schedule } from "@ghost-narrator/core";
import type { Result, SpeechSpan } from "@ghost-narrator/core";
import type { StoredBundle } from "./fixture-bundle";

/** One step of the sample timing controls, in milliseconds (1 s). */
export const SAMPLE_STEP_MS = 1000;

/**
 * Silence on the sample timeline. `nextSpan` is the index of the speech span that starts at `end`,
 * or null when the gap runs to the end of the clip. Only a gap with a next span can change, because
 * its right edge is that span's start.
 */
export interface SampleGap {
  start: number;
  end: number;
  nextSpan: number | null;
}

/** The gaps between the speech spans, from core deriveGaps (the same definition the scheduler uses). */
export function sampleGaps(durationMs: number, speech: readonly SpeechSpan[]): Result<SampleGap[]> {
  const gaps = deriveGaps(durationMs, speech, []);
  if (!gaps.ok) return gaps;
  return ok(
    gaps.value.map((gap) => {
      const index = speech.findIndex((span) => span.start === gap.end);
      return { start: gap.start, end: gap.end, nextSpan: index === -1 ? null : index };
    }),
  );
}

export function removeSpeech(speech: readonly SpeechSpan[], index: number): SpeechSpan[] {
  return speech.filter((_, i) => i !== index);
}

export function shiftSpeechEnd(
  speech: readonly SpeechSpan[],
  index: number,
  deltaMs: number,
): SpeechSpan[] {
  return speech.map((span, i) =>
    i === index ? { start: span.start, end: span.end + deltaMs } : span,
  );
}

export function shiftSpeechStart(
  speech: readonly SpeechSpan[],
  index: number,
  deltaMs: number,
): SpeechSpan[] {
  return speech.map((span, i) =>
    i === index ? { start: span.start + deltaMs, end: span.end } : span,
  );
}

/**
 * Runs the core scheduler on a candidate speech map in the browser. A candidate that breaks the
 * speech rules (empty span, span outside the clip, overlap) is refused with core's message. Nothing
 * is stored here.
 */
export function checkSampleTiming(
  bundle: StoredBundle,
  speech: SpeechSpan[],
): Result<SpeechSpan[]> {
  const result = schedule({
    durationMs: bundle.durationMs,
    speech,
    readAloud: bundle.readAloud,
    shots: bundle.shots,
    cues: bundle.cues,
    config: bundle.config,
  });
  return result.ok ? ok(speech) : err(result.error.code, result.error.message);
}

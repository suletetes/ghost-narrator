import type { Gap, Millis, ReadAloud, SpeechSpan } from "./index";
import { complement } from "./intervals";
import { err, ok } from "./result";
import type { Result } from "./result";

export function isMillis(n: unknown): n is Millis {
  return typeof n === "number" && Number.isInteger(n) && n >= 0;
}

function validInterval(i: { start: unknown; end: unknown }, durationMs: Millis): boolean {
  return isMillis(i.start) && isMillis(i.end) && i.start < i.end && i.end <= durationMs;
}

/** Speech spans must be sorted and must not overlap (REQ-SCH-014). Touching is allowed. */
export function validateSpeech(durationMs: Millis, speech: readonly SpeechSpan[]): string | null {
  for (let i = 0; i < speech.length; i++) {
    const s = speech[i];
    if (!s || !validInterval(s, durationMs))
      return `Speech span ${i} is not a valid interval inside the clip.`;
    const prev = speech[i - 1];
    if (prev && s.start < prev.end)
      return `Speech span ${i} is unsorted or overlaps the one before.`;
  }
  return null;
}

export function validateReadAloud(
  durationMs: Millis,
  readAloud: readonly ReadAloud[],
): string | null {
  for (let i = 0; i < readAloud.length; i++) {
    const r = readAloud[i];
    if (!r || !validInterval(r, durationMs))
      return `Read-aloud block ${i} is not a valid interval inside the clip.`;
  }
  return null;
}

/**
 * Gaps are the parts of the clip not covered by speech or read-aloud blocks
 * (REQ-SPC-003, REQ-SPC-004, REQ-TIT-003). Kind is `silence` when the clip has speech, else `no-speech`.
 */
export function deriveGaps(
  durationMs: Millis,
  speech: readonly SpeechSpan[],
  readAloud: readonly ReadAloud[],
): Result<Gap[]> {
  if (!isMillis(durationMs) || durationMs === 0)
    return err("E_VALIDATION", "Duration must be a positive integer.");
  const bad = validateSpeech(durationMs, speech) ?? validateReadAloud(durationMs, readAloud);
  if (bad) return err("E_VALIDATION", bad);
  const kind = speech.length === 0 ? "no-speech" : "silence";
  return ok(complement(durationMs, [...speech, ...readAloud]).map((g) => ({ ...g, kind })));
}

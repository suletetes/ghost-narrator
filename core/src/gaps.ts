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
  speech: readonly SpeechSpan[] = [],
): string | null {
  const ids = new Set<string>();
  for (let i = 0; i < readAloud.length; i++) {
    const r = readAloud[i];
    if (!r || !validInterval(r, durationMs))
      return `Read-aloud block ${i} is not a valid interval inside the clip.`;
    if (ids.has(r.id)) return `Read-aloud id ${r.id} is repeated.`;
    ids.add(r.id);
    // A title-card cue is placed at its whole block, so a block covering dialogue would put the
    // description on top of speech. deriveGaps alone cannot prevent that (audit finding 1).
    for (const s of speech) {
      if (r.start < s.end && s.start < r.end)
        return `Read-aloud block ${i} overlaps a speech span.`;
    }
  }
  // Title-card cues are placed at their read-aloud block. Two overlapping blocks would therefore
  // place two descriptions on top of each other, so reject them (BUG-023). Sort a copy so callers
  // are not required to supply blocks in order.
  const sorted = [...readAloud].sort((a, b) => a.start - b.start || a.end - b.end);
  for (let i = 1; i < sorted.length; i++) {
    const previous = sorted[i - 1] as ReadAloud;
    const current = sorted[i] as ReadAloud;
    if (current.start < previous.end) return `Read-aloud block ${i} overlaps another block.`;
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
  const bad =
    validateSpeech(durationMs, speech) ?? validateReadAloud(durationMs, readAloud, speech);
  if (bad) return err("E_VALIDATION", bad);
  const kind = speech.length === 0 ? "no-speech" : "silence";
  return ok(complement(durationMs, [...speech, ...readAloud]).map((g) => ({ ...g, kind })));
}

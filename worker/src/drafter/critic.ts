import { z } from "zod";
import { err, ok, type Result } from "../../../core/src/result";
import { normalizeCueText } from "../../../core/src/webvtt/parse";
import type { DraftCue } from "../cues";

/** Closed list of checks the critic reports (SA-021, REQ-CRT-002). */
export const CRITIC_CHECKS = ["length", "continuity", "speculation", "duplication"] as const;
export type CriticCheck = (typeof CRITIC_CHECKS)[number];

/** Closed list of results a check can have (SA-021, REQ-CRT-002). */
export const CRITIC_RESULTS = ["ok", "shorten", "rewrite", "reject"] as const;
export type CriticResultValue = (typeof CRITIC_RESULTS)[number];

/** Standard cue length limit in words (Assumption A-07, REQ-CRT-001). */
export const LENGTH_LIMIT_WORDS = 20;

/** At most this many shortened drafts for one cue (Assumption A-08, REQ-CRT-007). */
export const MAX_SHORTENED_DRAFTS = 2;

export const criticFindingSchema = z
  .object({
    check: z.enum(CRITIC_CHECKS),
    result: z.enum(CRITIC_RESULTS),
    note: z.string().max(280),
  })
  .strict();

export type CriticFinding = z.infer<typeof criticFindingSchema>;

/**
 * Critic model output. The schema is strict: an unknown field fails validation, like the draft
 * schema (audit finding 10). `findings` holds at most eight items.
 */
export const criticOutputSchema = z
  .object({
    findings: z.array(criticFindingSchema).max(8),
    shortened: z
      .string()
      .min(1)
      .max(500)
      .refine((text) => text.trim().length > 0, "Shortened text must not be blank.")
      .optional(),
  })
  .strict();

export type CriticOutput = z.infer<typeof criticOutputSchema>;

/** The critic model port. The Bedrock adapter and the fake both implement it. */
export interface CriticModel {
  critique(input: { text: string; neighbors: string[] }): Promise<Result<CriticOutput>>;
}

/** Words are runs of non-whitespace, the same rule as the reading time in core. */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter((word) => word.length > 0).length;
}

/** The deterministic length check (REQ-CRT-001). Over 20 words returns `shorten`. */
export function lengthFinding(text: string): CriticFinding {
  const words = wordCount(text);
  if (words <= LENGTH_LIMIT_WORDS) {
    return { check: "length", result: "ok", note: `${words} words.` };
  }
  return {
    check: "length",
    result: "shorten",
    note: `${words} words. The standard limit is ${LENGTH_LIMIT_WORDS}.`,
  };
}

/** The deterministic duplication check: the same text, ignoring case and spacing, as a neighbor. */
export function duplicationFinding(text: string, neighbors: readonly string[]): CriticFinding {
  const key = normalizeCueText(text).toLowerCase();
  const duplicate = neighbors.some((neighbor) => normalizeCueText(neighbor).toLowerCase() === key);
  if (duplicate) {
    return { check: "duplication", result: "reject", note: "The same text as a neighboring cue." };
  }
  return { check: "duplication", result: "ok", note: "No neighboring cue has this text." };
}

export interface CriticReport {
  findings: CriticFinding[];
  shortened: string | null;
}

/**
 * One critic pass for one cue. The length and duplication checks run in code, and the model adds
 * its own findings. A model error is returned as is. The cue itself is never changed, so its status
 * stays the same (REQ-CRT-005).
 */
export async function reviewCue(
  model: CriticModel,
  text: string,
  neighbors: readonly string[],
): Promise<Result<CriticReport>> {
  const answer = await model.critique({ text, neighbors: [...neighbors] });
  if (!answer.ok) return answer;
  return ok({
    findings: [lengthFinding(text), duplicationFinding(text, neighbors), ...answer.value.findings],
    shortened: answer.value.shortened ?? null,
  });
}

/** Number of shortened drafts already made for a cue (REQ-CRT-007). */
export function shortenedCount(cues: readonly DraftCue[], originalId: string): number {
  return cues.filter((cue) => cue.replacesCueId === originalId).length;
}

/**
 * Makes the shortened draft of an over-long cue (REQ-CRT-006). The draft is a new cue with status
 * draft that replaces the original. It is refused at the cap (A-08), and when it is still over the
 * word limit.
 */
export function shortenedDraft(
  original: DraftCue,
  text: string,
  existingShortened: number,
  newId: string,
): Result<DraftCue> {
  if (existingShortened >= MAX_SHORTENED_DRAFTS) {
    return err("E_CAP_EXCEEDED", "A cue can have at most two shortened drafts.");
  }
  const normalized = normalizeCueText(text);
  if (normalized.length === 0) return err("E_VALIDATION", "The shortened text is blank.");
  if (wordCount(normalized) > LENGTH_LIMIT_WORDS) {
    return err("E_VALIDATION", `The shortened text is still over ${LENGTH_LIMIT_WORDS} words.`);
  }
  const draft: DraftCue = {
    id: newId,
    shotId: original.shotId,
    text: normalized,
    anchor: original.anchor,
    status: "draft",
    confidence: original.confidence,
    replacesCueId: original.id,
  };
  if (original.source !== undefined) draft.source = original.source;
  return ok(draft);
}

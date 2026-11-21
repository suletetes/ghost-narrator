import type { Project } from "../../core/src/index";
import { err, ok, type Result } from "../../core/src/result";
import {
  MAX_SHORTENED_DRAFTS,
  reviewCue,
  shortenedDraft,
  type CriticModel,
} from "./drafter/critic";
import type { CueMeasurer } from "./measure/types";
import { RATE_DEFAULT, resolveVoiceId } from "./measure/types";
import { instructionFlagFor, type BoothCue, type BoothFlag } from "./publish";

/** The shorten request from the Booth: one approved cue that the scheduler could not place. */
export interface ShortenEvent {
  kind: "shorten";
  projectId: string;
  cueId: string;
}

export interface ShortenDeps {
  getProject(projectId: string): Promise<Project | null>;
  listCues(projectId: string): Promise<BoothCue[]>;
  putCue(projectId: string, cue: BoothCue): Promise<void>;
  /**
   * Atomically claims the next cap slot for this cue, returning its index or null when the cap is
   * full. Claiming before the paid calls makes the count check safe under concurrency (BUG-020).
   */
  reserveShorten(projectId: string, cueId: string, max: number): Promise<number | null>;
  /** Returns a claimed slot when no draft was stored, so a failed attempt does not use a slot. */
  releaseShorten(projectId: string, cueId: string, slot: number): Promise<void>;
  /** Stores the instruction-phrase flag of a shortened draft (REQ-SEC-023). */
  putFlag(projectId: string, flag: BoothFlag): Promise<void>;
  drafter: CriticModel;
  measurer: CueMeasurer;
  /** Voice ids from POLLY_VOICE_IDS. The first one is used when the project has no voice. */
  voiceIds: readonly string[];
  newId: () => string;
  /** ISO time for the flag record. Defaults to the clock. */
  now?: () => string;
}

/**
 * Asks the critic for a shorter version of an approved cue and stores it as a new measured draft
 * that replaces the cue (REQ-CRT-003, REQ-CRT-006, A12). The original cue does not change.
 * The worker enforces the cap of two shortened drafts per cue (A-08, REQ-CRT-007) before it makes
 * the critic call. A draft that cannot be measured is not stored, so it does not use a cap slot.
 */
export async function shortenCue(
  deps: ShortenDeps,
  event: ShortenEvent,
): Promise<Result<BoothCue>> {
  const project = await deps.getProject(event.projectId);
  if (!project) return err("E_NOT_FOUND", "Project not found.");
  const cues = await deps.listCues(event.projectId);
  const original = cues.find((c) => c.id === event.cueId);
  if (!original) return err("E_NOT_FOUND", "Cue not found.");
  if (original.status !== "approved") {
    return err("E_STATE_ILLEGAL_TRANSITION", "Only an approved cue can get a shorter version.");
  }
  // Refuse a missing voice before claiming a slot or calling the critic (audit finding 10).
  const voice = resolveVoiceId(project.voiceId, deps.voiceIds);
  if (!voice.ok) return voice;
  const voiceId = voice.value;
  // Claim a cap slot before the critic and Polly calls. Counting the stored cues and then writing
  // unconditionally let two concurrent requests both pass the cap (BUG-020); a conditional write
  // of the slot item gives exactly one winner per slot.
  const slot = await deps.reserveShorten(event.projectId, event.cueId, MAX_SHORTENED_DRAFTS);
  if (slot === null) {
    return err(
      "E_CAP_EXCEEDED",
      `A cue can have at most ${MAX_SHORTENED_DRAFTS} shortened drafts.`,
    );
  }
  let reserved = true;
  try {
    const neighbors = cues.filter((c) => c.id !== event.cueId).map((c) => c.text);
    const review = await reviewCue(deps.drafter, original.text, neighbors);
    if (!review.ok) return review;
    if (review.value.shortened === null) {
      return err("E_VALIDATION", "The critic returned no shorter version of this cue.");
    }

    const made = shortenedDraft(original, review.value.shortened, slot, deps.newId());
    if (!made.ok) return made;

    const rate = project.speakingRate ?? RATE_DEFAULT;
    const measured = await deps.measurer.measureAndRender({
      projectId: event.projectId,
      cueId: made.value.id,
      text: made.value.text,
      voiceId,
      rate,
    });
    if (!measured.ok) return measured;

    const draft: BoothCue = {
      ...made.value,
      duration: measured.value.durationMs,
      measuredHash: measured.value.measuredHash,
      version: 1,
    };
    await deps.putCue(event.projectId, draft);
    // The draft is stored, so keep the slot claimed even if the flag write below fails.
    reserved = false;
    const flag = instructionFlagFor(draft, deps.now?.() ?? new Date().toISOString());
    if (flag !== null) await deps.putFlag(event.projectId, flag);
    return ok(draft);
  } finally {
    if (reserved) await deps.releaseShorten(event.projectId, event.cueId, slot);
  }
}

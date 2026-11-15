import { ok, type Result } from "../../../core/src/result";
import type { CriticModel, CriticOutput } from "./critic";
import type { DraftedCue } from "./schemas";
import type { DraftInput, ImageRef, VisionDrafter } from "./port";

export interface FakeDrafterOptions {
  /** Scripted draft result for each call. Defaults to a deterministic description. */
  draft?: (input: DraftInput, call: number) => Result<DraftedCue>;
  /** Scripted OCR result for each card. Defaults to a deterministic text. */
  readCard?: (frame: ImageRef, call: number) => Result<{ text: string }>;
  /** Scripted critic result. Defaults to no findings. */
  critique?: (input: { text: string; neighbors: string[] }, call: number) => Result<CriticOutput>;
}

/**
 * Fake vision drafter for tests and the fake pipeline run (ghost-narrator design 14). It records
 * every call so tests can count model calls, for example to check the description cache.
 */
export class FakeDrafter implements VisionDrafter, CriticModel {
  readonly draftCalls: DraftInput[] = [];
  readonly readCalls: ImageRef[] = [];
  readonly critiqueCalls: Array<{ text: string; neighbors: string[] }> = [];

  constructor(private readonly options: FakeDrafterOptions = {}) {}

  async critique(input: { text: string; neighbors: string[] }): Promise<Result<CriticOutput>> {
    this.critiqueCalls.push(input);
    const call = this.critiqueCalls.length;
    if (this.options.critique) return this.options.critique(input, call);
    return ok({ findings: [] });
  }

  async draft(input: DraftInput): Promise<Result<DraftedCue>> {
    this.draftCalls.push(input);
    const call = this.draftCalls.length;
    if (this.options.draft) return this.options.draft(input, call);
    const first = input.keyframes[0] ?? "no-frame";
    return ok({ text: `A fake description for ${first}.`, confidence: 0.5 });
  }

  async readCard(frame: ImageRef): Promise<Result<{ text: string }>> {
    this.readCalls.push(frame);
    const call = this.readCalls.length;
    if (this.options.readCard) return this.options.readCard(frame, call);
    return ok({ text: `Fake title text from ${frame}` });
  }
}

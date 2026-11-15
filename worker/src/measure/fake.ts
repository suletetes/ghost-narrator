import type { Millis } from "../../../core/src/index";
import { ok, type Result } from "../../../core/src/result";
import { normalizeCueText } from "../../../core/src/webvtt/parse";
import type { ObjectStore } from "../store";
import {
  measurementIdentity,
  validateMeasureInput,
  type CueMeasurer,
  type MeasureInput,
  type MeasureOutput,
} from "./types";

/**
 * Fake measurer for tests and the fake run. It stores a placeholder object under the real key and
 * returns a length from the text. The bytes are not audio, and the length is not a measurement.
 */
export class FakeMeasurer implements CueMeasurer {
  readonly calls: MeasureInput[] = [];

  constructor(
    private readonly store: ObjectStore,
    private readonly voiceIds: readonly string[],
  ) {}

  async measureAndRender(input: MeasureInput): Promise<Result<MeasureOutput>> {
    this.calls.push(input);
    const valid = validateMeasureInput(input, this.voiceIds);
    if (!valid.ok) return valid;
    const { measuredHash, key } = measurementIdentity(input);
    const durationMs: Millis = Math.max(1000, normalizeCueText(input.text).length * 60);
    await this.store.putBytes(
      key,
      new TextEncoder().encode(`fake-audio ${durationMs}`),
      "audio/mpeg",
    );
    return ok({ durationMs, key, measuredHash });
  }
}

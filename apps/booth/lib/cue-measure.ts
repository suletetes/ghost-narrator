import { err, ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";
/** Speaking rate limits and default (Assumption A-12). They match RATE_MIN, RATE_MAX and RATE_DEFAULT in worker/src/measure/types.ts. */
export const RATE_MIN = 0.5;
export const RATE_MAX = 2.0;
export const RATE_DEFAULT = 1.0;
import type { CueMeasurer, MeasureInput, MeasureOutput } from "@ghost-narrator/worker";
import { workerFromEnv } from "./worker";
import type { WorkerCaller } from "./worker";

/** Voices from POLLY_VOICE_IDS, a comma separated list (Assumption A-12). */
export function voiceIdsFrom(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v !== "");
}

/** The message and code for a measurement the server cannot make (the Polly path is not configured). */
export const MEASURER_NOT_CONFIGURED = "Speech measurement is not configured on this server.";

/** A measurer the Booth calls. `configured` is false when no measuring path is set up, as for AudioMixer. */
export interface BoothCueMeasurer extends CueMeasurer {
  readonly configured: boolean;
}

/** Measurer used when no Polly configuration is present. It returns a coded error and makes no call. */
export function unconfiguredMeasurer(): BoothCueMeasurer {
  return {
    configured: false,
    async measureAndRender(): Promise<Result<MeasureOutput>> {
      return err("E_POLLY", MEASURER_NOT_CONFIGURED);
    },
  };
}

/**
 * The measurer that renders and measures a cue in the worker (`measure` event, REQ-SCH-001). The worker
 * stores the audio and returns its length. The reply must name the cue's audio key and the hash the Booth
 * computes for the same text, voice and rate. Any other reply is refused, so a duration is never stored
 * for different audio. The audio key form matches `audioKey` in worker/src/measure/types.ts.
 */
export function workerMeasurer(worker: WorkerCaller): BoothCueMeasurer {
  return {
    configured: true,
    async measureAndRender(input: MeasureInput): Promise<Result<MeasureOutput>> {
      const reply = await worker.call(
        {
          kind: "measure",
          projectId: input.projectId,
          cueId: input.cueId,
          text: input.text,
          voiceId: input.voiceId,
          rate: input.rate,
        },
        "E_POLLY",
      );
      if (!reply.ok) return reply;
      const value = reply.value as
        { durationMs?: unknown; key?: unknown; measuredHash?: unknown } | null | undefined;
      const measuredHash = hashMeasurement(input.text, input.voiceId, input.rate);
      const key = `audio/${input.projectId}/${input.cueId}/${measuredHash}.mp3`;
      if (
        typeof value?.durationMs !== "number" ||
        !Number.isInteger(value.durationMs) ||
        value.durationMs <= 0 ||
        value.key !== key ||
        value.measuredHash !== measuredHash
      ) {
        return err("E_POLLY", "The worker did not return the measured cue.");
      }
      return ok({ durationMs: value.durationMs, key, measuredHash });
    },
  };
}

/**
 * The measurer for this server. It calls the worker only when POLLY_VOICE_IDS lists at least one voice
 * and the worker is configured (WORKER_FUNCTION_NAME). When either is missing it is the unconfigured
 * measurer: it returns E_POLLY and makes no call.
 */
export function measurerFromEnv(
  env: Record<string, string | undefined> = process.env,
  worker: WorkerCaller | null = workerFromEnv(env),
): BoothCueMeasurer {
  if (worker === null || voiceIdsFrom(env.POLLY_VOICE_IDS).length === 0) {
    return unconfiguredMeasurer();
  }
  return workerMeasurer(worker);
}

/** The speaking rate of a project, or the default when none is stored. */
export function rateOf(stored: number | undefined): number {
  return stored ?? RATE_DEFAULT;
}

export function isRateAllowed(rate: number): boolean {
  return Number.isFinite(rate) && rate >= RATE_MIN && rate <= RATE_MAX;
}

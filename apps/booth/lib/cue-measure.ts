import { err } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
/** Speaking rate limits and default (Assumption A-12). They match RATE_MIN, RATE_MAX and RATE_DEFAULT in worker/src/measure/types.ts. */
export const RATE_MIN = 0.5;
export const RATE_MAX = 2.0;
export const RATE_DEFAULT = 1.0;
import type { CueMeasurer, MeasureOutput } from "@ghost-narrator/worker";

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

/** The speaking rate of a project, or the default when none is stored. */
export function rateOf(stored: number | undefined): number {
  return stored ?? RATE_DEFAULT;
}

export function isRateAllowed(rate: number): boolean {
  return Number.isFinite(rate) && rate >= RATE_MIN && rate <= RATE_MAX;
}

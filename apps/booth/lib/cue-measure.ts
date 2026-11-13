import { err } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { RATE_DEFAULT, RATE_MAX, RATE_MIN } from "@ghost-narrator/worker";
import type { CueMeasurer, MeasureOutput } from "@ghost-narrator/worker";

/** Voices from POLLY_VOICE_IDS, a comma separated list (Assumption A-12). */
export function voiceIdsFrom(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v !== "");
}

/** Measurer used when no Polly configuration is present. It returns a coded error and makes no call. */
export function unconfiguredMeasurer(): CueMeasurer {
  return {
    async measureAndRender(): Promise<Result<MeasureOutput>> {
      return err("E_POLLY", "Speech measurement is not configured on this server.");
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

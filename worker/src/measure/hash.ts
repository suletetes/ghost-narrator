import { createHash } from "node:crypto";
import { normalizeCueText } from "../../../core/src/webvtt/parse";

/**
 * Measurement hash for a cue: SHA-256 in lowercase hex over `v1|<voiceId>|<rate>|<normalized text>`.
 * The rate has exactly three decimals. Core never hashes, so this lives in the worker (REQ-REV-014).
 */
export function hashMeasurement(text: string, voiceId: string, speakingRate: number): string {
  const input = `v1|${voiceId}|${speakingRate.toFixed(3)}|${normalizeCueText(text)}`;
  return createHash("sha256").update(input, "utf8").digest("hex");
}

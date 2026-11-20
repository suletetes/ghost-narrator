import { createHash } from "node:crypto";
import { normalizeCueText } from "../../../core/src/webvtt/parse";

/**
 * Measurement hash for a cue: SHA-256 in lowercase hex over `v1|<voiceId>|<ratePercent>|<normalized text>`.
 * The rate is the integer percent that Polly actually renders (BUG-017), so two rates that render
 * the same SSML cannot collide and a cached hit always matches the rendered audio (REQ-REV-014).
 * Core never hashes, so this lives in the worker.
 */
export function hashMeasurement(text: string, voiceId: string, speakingRate: number): string {
  const ratePercent = Math.round(speakingRate * 100);
  const input = `v1|${voiceId}|${ratePercent}|${normalizeCueText(text)}`;
  return createHash("sha256").update(input, "utf8").digest("hex");
}

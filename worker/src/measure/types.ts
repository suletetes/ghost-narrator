import { VoiceId } from "@aws-sdk/client-polly";
import type { Millis } from "../../../core/src/index";
import { err, ok, type Result } from "../../../core/src/result";
import { normalizeCueText } from "../../../core/src/webvtt/parse";
import { assertObjectKey } from "../store";
import { hashMeasurement } from "./hash";

/** Speaking rate limits and default (Assumption A-12, REQ-STU-012). */
export const RATE_MIN = 0.5;
export const RATE_MAX = 2.0;
export const RATE_DEFAULT = 1.0;

export interface MeasureInput {
  projectId: string;
  cueId: string;
  text: string;
  voiceId: string;
  rate: number;
}

export interface MeasureOutput {
  /** Length of the rendered audio. This is the duration of record (REQ-SCH-001). */
  durationMs: Millis;
  /** Object key of the rendered audio: `audio/<projectId>/<cueId>/<measuredHash>.mp3`. */
  key: string;
  measuredHash: string;
}

/** Renders one cue's audio and measures it (N-04). */
export interface CueMeasurer {
  measureAndRender(input: MeasureInput): Promise<Result<MeasureOutput>>;
}

/** Object key for a cue's audio. A new text, voice or rate gives a new key (design 10.1). */
export function audioKey(projectId: string, cueId: string, measuredHash: string): string {
  const key = `audio/${projectId}/${cueId}/${measuredHash}.mp3`;
  assertObjectKey(key);
  return key;
}

/** The Polly voice ids, from the SDK's closed `VoiceId` enum. Used to validate settings at startup. */
const VOICE_ID_SET: ReadonlySet<string> = new Set(Object.values(VoiceId));

/** True when `value` is a real Amazon Polly voice id (audit finding 10). */
export function isPollyVoiceId(value: string): boolean {
  return VOICE_ID_SET.has(value);
}

/**
 * Splits a comma-separated POLLY_VOICE_IDS setting and refuses any value outside the Polly voice
 * union. Fails at startup, before a paid synthesis call can be made with a bogus voice.
 */
export function parsePollyVoiceIds(raw: string | undefined): Result<string[]> {
  const ids = (raw ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v !== "");
  if (ids.length === 0) return err("E_VALIDATION", "POLLY_VOICE_IDS is not set.");
  for (const id of ids) {
    if (!isPollyVoiceId(id)) {
      return err(
        "E_VALIDATION",
        "POLLY_VOICE_IDS contains a voice that Amazon Polly does not have.",
      );
    }
  }
  return ok(ids);
}

/**
 * Resolves the voice of a measurement: the project's choice first, then the configured default.
 * An empty result is a configuration error, not something to pass to Polly (audit finding 10).
 */
export function resolveVoiceId(
  projectVoiceId: string | undefined,
  voiceIds: readonly string[],
): Result<string> {
  const voiceId = projectVoiceId ?? voiceIds[0];
  if (voiceId === undefined || voiceId.trim() === "") {
    return err("E_VALIDATION", "No Polly voice is configured.");
  }
  return ok(voiceId);
}

/** Checks a measure request. The voice must be one of POLLY_VOICE_IDS (A-12). */
export function validateMeasureInput(
  input: MeasureInput,
  voiceIds: readonly string[],
): Result<void> {
  if (normalizeCueText(input.text).length === 0) {
    return err("E_VALIDATION", "A cue needs text to be measured.");
  }
  if (!voiceIds.includes(input.voiceId)) {
    return err("E_VALIDATION", "The voice is not in the configured voice list.");
  }
  if (!Number.isFinite(input.rate) || input.rate < RATE_MIN || input.rate > RATE_MAX) {
    return err("E_VALIDATION", `The speaking rate must be from ${RATE_MIN} to ${RATE_MAX}.`);
  }
  return ok(undefined);
}

/** Hash and key of a validated request. The text is normalized first, as the hash does. */
export function measurementIdentity(input: MeasureInput): { measuredHash: string; key: string } {
  const measuredHash = hashMeasurement(input.text, input.voiceId, input.rate);
  return { measuredHash, key: audioKey(input.projectId, input.cueId, measuredHash) };
}

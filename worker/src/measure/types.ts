import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Millis } from "../../../core/src/index";
import { err, ok, type Result } from "../../../core/src/result";
import { normalizeCueText } from "../../../core/src/webvtt/parse";
import { parseMediaDurationMs } from "../ffmpeg/probe";
import { ffprobeDurationArgs } from "../ffmpeg/probe";
import { runFfmpeg } from "../ffmpeg/run";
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

/**
 * Reads the length of a rendered audio file with ffprobe. The bytes are written to a file in
 * `workDir` for the probe and removed afterwards.
 */
export function createAudioDurationReader(
  workDir: string,
): (audio: Uint8Array) => Promise<Result<Millis>> {
  return async (audio) => {
    const path = join(workDir, `${randomUUID()}.mp3`);
    try {
      await writeFile(path, audio);
      const out = await runFfmpeg({
        binary: "ffprobe",
        args: ffprobeDurationArgs(path),
        stage: "measure",
      });
      if (!out.ok) return out;
      return parseMediaDurationMs(out.value.stdout);
    } finally {
      await unlink(path).catch(() => undefined);
    }
  };
}

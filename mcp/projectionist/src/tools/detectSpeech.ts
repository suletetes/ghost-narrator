import type { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  parseSilenceSpans,
  silencedetectArgs,
  speechSpansFromSilence,
} from "@ghost-narrator/worker";
import { complement, type Interval, type Millis, type Result } from "@ghost-narrator/core";
import type { ToolContext } from "../context";
import { failure, success } from "../errors";
import { probeClip, runStage } from "../ffmpeg";
import { detectSpeechInput } from "../schemas";
import { resolveTarget } from "../target";

export type DetectSpeechInput = z.infer<typeof detectSpeechInput>;

export interface SpeechPlan {
  durationMs: Millis;
  speech: Interval[];
  gaps: Interval[];
}

/**
 * Speech spans and gaps of a clip. Silence comes from ffmpeg silencedetect with the given noise
 * floor and minimum length. Speech is the complement of silence over `[0, duration)`, and spans of
 * any length are kept (SA-011). Gaps are the complement of speech (AC-MCP-3). A clip with no audio
 * stream has no speech and one gap that covers the whole clip (AC-MCP-4).
 */
export async function planSpeech(
  context: ToolContext,
  file: string,
  noiseDb: number,
  minSilenceMs: number,
): Promise<Result<SpeechPlan>> {
  const probe = await probeClip(context, file);
  if (!probe.ok) return probe;
  const durationMs = probe.value.durationMs;

  let speech: Interval[];
  if (probe.value.audioCodec === null) {
    speech = [];
  } else {
    const silence = await runStage(
      context,
      "ffmpeg",
      silencedetectArgs(file, noiseDb, minSilenceMs),
      "speech-map",
    );
    if (!silence.ok) return silence;
    speech = speechSpansFromSilence(
      parseSilenceSpans(silence.value.stderr, durationMs),
      durationMs,
    );
  }
  return { ok: true, value: { durationMs, speech, gaps: complement(durationMs, speech) } };
}

/** The `detect_speech` tool. The result echoes the noise floor and minimum silence it used. */
export async function runDetectSpeech(
  input: DetectSpeechInput,
  context: ToolContext,
): Promise<CallToolResult> {
  const file = await resolveTarget(context.workdir, input, context.scratchDir);
  if (!file.ok) return failure(file.error.code, file.error.message);
  const plan = await planSpeech(context, file.value, input.noiseDb, input.minSilenceMs);
  if (!plan.ok) return failure(plan.error.code, plan.error.message);
  return success({
    durationMs: plan.value.durationMs,
    noiseDb: input.noiseDb,
    minSilenceMs: input.minSilenceMs,
    speech: plan.value.speech,
    gaps: plan.value.gaps,
  });
}

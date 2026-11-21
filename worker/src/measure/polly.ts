import { SynthesizeSpeechCommand, type PollyClient, type VoiceId } from "@aws-sdk/client-polly";
import type { Millis } from "../../../core/src/index";
import { err, ok, type Result } from "../../../core/src/result";
import { normalizeCueText } from "../../../core/src/webvtt/parse";
import type { ObjectStore } from "../store";
import {
  measurementIdentity,
  validateMeasureInput,
  type CueMeasurer,
  type MeasureInput,
  type MeasureOutput,
} from "./types";

/** Timeout of one Polly call (umbrella 10.1). */
export const POLLY_TIMEOUT_MS = 30_000;

/** One call plus two retries for `E_POLLY` (umbrella 10.1, design 10.1). */
export const POLLY_ATTEMPTS = 3;

/**
 * The part of the Polly client the measurer uses. It returns the audio bytes, or null when the
 * answer has no audio stream. Tests implement this interface, so no network call happens.
 */
export interface SynthesizeClient {
  synthesize(
    request: { voiceId: string; ssml: string },
    options: { signal: AbortSignal },
  ): Promise<Uint8Array | null>;
}

/** Adapts the AWS SDK Polly client. Neural engine, MP3 output, SSML text. */
export function synthesizeClientFrom(client: PollyClient): SynthesizeClient {
  return {
    async synthesize(request, options) {
      const response = await client.send(
        new SynthesizeSpeechCommand({
          Engine: "neural",
          OutputFormat: "mp3",
          // The SDK voice type is a closed union. The voice was checked against POLLY_VOICE_IDS
          // before this call (validateMeasureInput), so this cast is the only boundary.
          VoiceId: request.voiceId as VoiceId,
          TextType: "ssml",
          Text: request.ssml,
        }),
        { abortSignal: options.signal },
      );
      return response.AudioStream ? await response.AudioStream.transformToByteArray() : null;
    },
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** SSML with the speaking rate as a percentage. Polly accepts 50% to 200% for 0.5 to 2.0. */
export function ssmlFor(text: string, rate: number): string {
  const percent = Math.round(rate * 100);
  return `<speak><prosody rate="${percent}%">${escapeXml(normalizeCueText(text))}</prosody></speak>`;
}

export interface PollyMeasurerOptions {
  client: SynthesizeClient;
  store: ObjectStore;
  /** Reads the length of the rendered audio. The real one runs ffprobe on the bytes. */
  durationOf: (audio: Uint8Array) => Promise<Result<Millis>>;
  /** Voice ids from POLLY_VOICE_IDS. A voice outside this list is refused. */
  voiceIds: readonly string[];
  timeoutMs?: number;
  attempts?: number;
}

/** Renders a cue with Amazon Polly (Neural), measures it and stores the object (REQ-SCH-001). */
export class PollyMeasurer implements CueMeasurer {
  private readonly timeoutMs: number;
  private readonly attempts: number;

  constructor(private readonly options: PollyMeasurerOptions) {
    this.timeoutMs = options.timeoutMs ?? POLLY_TIMEOUT_MS;
    this.attempts = options.attempts ?? POLLY_ATTEMPTS;
  }

  async measureAndRender(input: MeasureInput): Promise<Result<MeasureOutput>> {
    const valid = validateMeasureInput(input, this.options.voiceIds);
    if (!valid.ok) return valid;

    const { measuredHash, key } = measurementIdentity(input);
    const ssml = ssmlFor(input.text, input.rate);

    let audio: Uint8Array | null = null;
    // The object key is the measurement identity. If the audio was already rendered by an earlier
    // attempt, reuse it instead of paying for another synthesis (audit finding 3). Recompute the
    // duration from the stored bytes, so a cached object with an unreadable duration is repaired by
    // the ordinary synthesis path below.
    try {
      if (await this.options.store.exists(key)) {
        const stored = await this.options.store.getBytes(key);
        if (stored !== null && stored.byteLength > 0) {
          const cachedDuration = await this.options.durationOf(stored);
          if (cachedDuration.ok) {
            return ok({ durationMs: cachedDuration.value, key, measuredHash });
          }
        }
      }
    } catch {
      // A failed existence/read probe must not block measurement. Fall through to Polly; a real
      // storage failure will surface from the putBytes below.
    }
    for (let attempt = 1; attempt <= this.attempts && audio === null; attempt++) {
      audio = await this.synthesizeOnce(input.voiceId, ssml);
    }
    if (audio === null) return err("E_POLLY", "Amazon Polly did not return audio.");

    const duration = await this.options.durationOf(audio);
    // ffprobe reports E_FFMPEG (process failed) or E_INGEST_UNSUPPORTED (unreadable output). Keep
    // the originating code instead of mislabelling it as a Polly failure (audit finding 8).
    if (!duration.ok) return duration;

    // The object is stored before the duration is returned, so every measured hash has audio.
    try {
      await this.options.store.putBytes(key, audio, "audio/mpeg");
    } catch {
      return err("E_AUDIO_UNAVAILABLE", "The rendered audio could not be stored.");
    }
    return ok({ durationMs: duration.value, key, measuredHash });
  }

  /** One Polly call with a timeout. A timeout or an error returns null, which counts as a failure. */
  private async synthesizeOnce(voiceId: string, ssml: string): Promise<Uint8Array | null> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("timeout"));
      }, this.timeoutMs);
    });
    try {
      return await Promise.race([
        this.options.client.synthesize({ voiceId, ssml }, { signal: controller.signal }),
        timeout,
      ]);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}

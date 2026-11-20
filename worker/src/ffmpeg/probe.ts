import { z } from "zod";
import type { Millis } from "../../../core/src/index";
import { err, ok, type Result } from "../../../core/src/result";
import { localPathArg } from "./run";

export interface ProbeResult {
  durationMs: Millis;
  container: string;
  videoCodec: string;
  /** Null when the clip has no audio stream. */
  audioCodec: string | null;
  width: number;
  height: number;
  frameRateNumerator: number;
  frameRateDenominator: number;
  /** True when the average and the base frame rate differ (REQ-ING-002). */
  frameRateVariable: boolean;
}

/** ffprobe arguments that print one JSON document with the format and the streams (REQ-ING-002). */
export function ffprobeArgs(filePath: string): string[] {
  return [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    localPathArg(filePath),
  ];
}

const streamSchema = z.object({
  codec_type: z.string(),
  codec_name: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  avg_frame_rate: z.string().optional(),
  r_frame_rate: z.string().optional(),
});

const probeSchema = z.object({
  format: z.object({
    format_name: z.string(),
    duration: z.string().optional(),
  }),
  streams: z.array(streamSchema),
});

const audioProbeSchema = z.object({
  format: z.object({ duration: z.string().optional() }),
});

interface Rate {
  numerator: number;
  denominator: number;
}

/** Parses an ffprobe rate such as "30000/1001". Zero or malformed rates return null. */
function parseRate(text: string | undefined): Rate | null {
  const match = /^(\d+)\/(\d+)$/.exec(text ?? "");
  if (!match) return null;
  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  if (numerator <= 0 || denominator <= 0) return null;
  return { numerator, denominator };
}

function sameRate(a: Rate, b: Rate): boolean {
  return a.numerator * b.denominator === b.numerator * a.denominator;
}

function unsupported(message: string): Result<never> {
  return err("E_INGEST_UNSUPPORTED", message);
}

/**
 * Reads the ffprobe JSON. A file with no video stream, no duration or no frame rate is
 * `E_INGEST_UNSUPPORTED` (REQ-ING-004, REQ-ING-008). The JSON comes from a file the user
 * uploaded, so it is parsed against a schema and never trusted.
 */
export function parseProbe(json: string): Result<ProbeResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return unsupported("The file is not a decodable video.");
  }
  const parsed = probeSchema.safeParse(raw);
  if (!parsed.success) return unsupported("The file is not a decodable video.");

  const { format, streams } = parsed.data;
  const video = streams.find((s) => s.codec_type === "video");
  if (!video) return unsupported("The file has no video stream.");
  if (video.codec_name === undefined || video.width === undefined || video.height === undefined) {
    return unsupported("The video stream has no codec or frame size.");
  }

  const average = parseRate(video.avg_frame_rate);
  if (!average) return unsupported("The video stream has no frame rate.");
  const base = parseRate(video.r_frame_rate);

  const seconds = Number(format.duration);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return unsupported("The file has no duration.");
  }

  const audio = streams.find((s) => s.codec_type === "audio");
  return ok({
    durationMs: Math.round(seconds * 1000),
    container: format.format_name,
    videoCodec: video.codec_name,
    audioCodec: audio?.codec_name ?? null,
    width: video.width,
    height: video.height,
    frameRateNumerator: average.numerator,
    frameRateDenominator: average.denominator,
    frameRateVariable: base !== null && !sameRate(base, average),
  });
}

/** ffprobe arguments for the duration of a rendered audio file. */
export function ffprobeDurationArgs(filePath: string): string[] {
  return ["-v", "error", "-print_format", "json", "-show_format", localPathArg(filePath)];
}

/** Reads the duration of an audio file from ffprobe JSON, in integer milliseconds. */
export function parseMediaDurationMs(json: string): Result<Millis> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return err("E_INGEST_UNSUPPORTED", "The media duration could not be read.");
  }
  const parsed = audioProbeSchema.safeParse(raw);
  const seconds = parsed.success ? Number(parsed.data.format.duration) : Number.NaN;
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return err("E_INGEST_UNSUPPORTED", "The media duration could not be read.");
  }
  // A real but sub-millisecond render rounds to 0 ms; clamp to 1 ms so a very short cue measures
  // successfully instead of failing the run with E_POLLY (BUG-027).
  return ok(Math.max(1, Math.round(seconds * 1000)));
}

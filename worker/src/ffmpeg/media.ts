import type { Millis } from "../../../core/src/index";
import type { Interval } from "../../../core/src/intervals";
import { ok, type Result } from "../../../core/src/result";
import {
  blackdetectArgs,
  lumaArgs,
  parseBlackSpans,
  parseLumaSamples,
  type LumaSample,
} from "./black";
import { frameArgs } from "./keyframes";
import { ffprobeArgs, parseProbe, type ProbeResult } from "./probe";
import { parseSceneCuts, sceneArgs } from "./scenes";
import { parseSilenceSpans, silencedetectArgs } from "./silence";
import { runFfmpeg, runProcess, type ProcessRunner } from "./run";

/**
 * The media operations the analysis handler needs. Tests replace this with a fake.
 * Every call takes an optional abort signal: the handler passes its per-stage signal so a timeout
 * or a cancel kills the underlying ffmpeg process instead of leaving it running (audit finding 4).
 */
export interface MediaPort {
  probe(file: string, signal?: AbortSignal): Promise<Result<ProbeResult>>;
  sceneCuts(file: string, signal?: AbortSignal): Promise<Result<Millis[]>>;
  blackSpans(
    file: string,
    blackMinMs: number,
    durationMs: Millis,
    signal?: AbortSignal,
  ): Promise<Result<Interval[]>>;
  lumaSamples(file: string, signal?: AbortSignal): Promise<Result<LumaSample[]>>;
  silenceSpans(file: string, durationMs: Millis, signal?: AbortSignal): Promise<Result<Interval[]>>;
  /** Writes one frame at `timeMs` to `outPath`. `stage` names the stage in an error message. */
  frameAt(
    file: string,
    timeMs: Millis,
    outPath: string,
    stage: "shots" | "title-cards",
    signal?: AbortSignal,
  ): Promise<Result<void>>;
}

/** The real media adapter that runs ffmpeg and ffprobe from the Lambda image (REQ-SEC-009). */
export function createFfmpegMedia(runner: ProcessRunner = runProcess): MediaPort {
  return {
    async probe(file, signal) {
      const out = await runFfmpeg(
        { binary: "ffprobe", args: ffprobeArgs(file), stage: "probe" },
        runner,
        undefined,
        signal,
      );
      if (!out.ok) return out;
      return parseProbe(out.value.stdout);
    },
    async sceneCuts(file, signal) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: sceneArgs(file), stage: "shots" },
        runner,
        undefined,
        signal,
      );
      if (!out.ok) return out;
      return ok(parseSceneCuts(out.value.stderr));
    },
    async blackSpans(file, blackMinMs, durationMs, signal) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: blackdetectArgs(file, blackMinMs), stage: "title-cards" },
        runner,
        undefined,
        signal,
      );
      if (!out.ok) return out;
      return ok(parseBlackSpans(out.value.stderr, durationMs));
    },
    async lumaSamples(file, signal) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: lumaArgs(file), stage: "title-cards" },
        runner,
        undefined,
        signal,
      );
      if (!out.ok) return out;
      return ok(parseLumaSamples(out.value.stderr));
    },
    async silenceSpans(file, durationMs, signal) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: silencedetectArgs(file), stage: "speech-map" },
        runner,
        undefined,
        signal,
      );
      if (!out.ok) return out;
      return ok(parseSilenceSpans(out.value.stderr, durationMs));
    },
    async frameAt(file, timeMs, outPath, stage, signal) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: frameArgs(file, timeMs, outPath), stage },
        runner,
        undefined,
        signal,
      );
      if (!out.ok) return out;
      return ok(undefined);
    },
  };
}

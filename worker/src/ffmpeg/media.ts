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

/** The media operations the analysis handler needs. Tests replace this with a fake. */
export interface MediaPort {
  probe(file: string): Promise<Result<ProbeResult>>;
  sceneCuts(file: string): Promise<Result<Millis[]>>;
  blackSpans(file: string, blackMinMs: number, durationMs: Millis): Promise<Result<Interval[]>>;
  lumaSamples(file: string): Promise<Result<LumaSample[]>>;
  silenceSpans(file: string, durationMs: Millis): Promise<Result<Interval[]>>;
  /** Writes one frame at `timeMs` to `outPath`. `stage` names the stage in an error message. */
  frameAt(
    file: string,
    timeMs: Millis,
    outPath: string,
    stage: "shots" | "title-cards",
  ): Promise<Result<void>>;
}

/** The real media adapter that runs ffmpeg and ffprobe from the Lambda image (REQ-SEC-009). */
export function createFfmpegMedia(runner: ProcessRunner = runProcess): MediaPort {
  return {
    async probe(file) {
      const out = await runFfmpeg(
        { binary: "ffprobe", args: ffprobeArgs(file), stage: "probe" },
        runner,
      );
      if (!out.ok) return out;
      return parseProbe(out.value.stdout);
    },
    async sceneCuts(file) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: sceneArgs(file), stage: "shots" },
        runner,
      );
      if (!out.ok) return out;
      return ok(parseSceneCuts(out.value.stderr));
    },
    async blackSpans(file, blackMinMs, durationMs) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: blackdetectArgs(file, blackMinMs), stage: "title-cards" },
        runner,
      );
      if (!out.ok) return out;
      return ok(parseBlackSpans(out.value.stderr, durationMs));
    },
    async lumaSamples(file) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: lumaArgs(file), stage: "title-cards" },
        runner,
      );
      if (!out.ok) return out;
      return ok(parseLumaSamples(out.value.stderr));
    },
    async silenceSpans(file, durationMs) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: silencedetectArgs(file), stage: "speech-map" },
        runner,
      );
      if (!out.ok) return out;
      return ok(parseSilenceSpans(out.value.stderr, durationMs));
    },
    async frameAt(file, timeMs, outPath, stage) {
      const out = await runFfmpeg(
        { binary: "ffmpeg", args: frameArgs(file, timeMs, outPath), stage },
        runner,
      );
      if (!out.ok) return out;
      return ok(undefined);
    },
  };
}

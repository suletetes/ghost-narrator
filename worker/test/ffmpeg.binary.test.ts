import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { complement } from "../../core/src/intervals";
import {
  parseBlackSpans,
  parseLumaSamples,
  blackdetectArgs,
  lumaArgs,
  titleCardCandidates,
} from "../src/ffmpeg/black";
import { ffprobeArgs, parseProbe } from "../src/ffmpeg/probe";
import { parseSceneCuts, sceneArgs } from "../src/ffmpeg/scenes";
import { parseSilenceSpans, silencedetectArgs } from "../src/ffmpeg/silence";
import { binaryAvailable, runFfmpeg } from "../src/ffmpeg/run";

// Needs real ffmpeg and ffprobe on PATH. Without them the suite is skipped, never faked (B4).
// The clip is generated here: two seconds of black with silence, then two seconds of a test
// pattern with a tone. It is not a real film.
const execFileAsync = promisify(execFile);
const hasFfmpeg = binaryAvailable("ffmpeg") && binaryAvailable("ffprobe");
const skipReason = hasFfmpeg
  ? "runs with ffmpeg and ffprobe on PATH"
  : "skipped: ffmpeg and ffprobe are not on PATH in this environment";

const TOLERANCE_MS = 250;

function near(value: number, expected: number): boolean {
  return Math.abs(value - expected) <= TOLERANCE_MS;
}

describe.skipIf(!hasFfmpeg)(`ffmpeg binary on a generated clip (${skipReason})`, () => {
  let dir = "";
  let clip = "";

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "gn-ffmpeg-"));
    clip = join(dir, "generated.mp4");
    await execFileAsync("ffmpeg", [
      "-hide_banner",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=black:s=160x120:r=10:d=2",
      "-f",
      "lavfi",
      "-i",
      "testsrc=s=160x120:r=10:d=2",
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=44100:cl=mono:d=2",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:d=2",
      "-filter_complex",
      "[0:v][1:v]concat=n=2:v=1:a=0[v];[2:a][3:a]concat=n=2:v=0:a=1[a]",
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      clip,
    ]);
  });

  afterAll(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("probes the generated clip and reports a duration near four seconds (REQ-ING-002)", async () => {
    const out = await runFfmpeg({ binary: "ffprobe", args: ffprobeArgs(clip), stage: "probe" });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const probe = parseProbe(out.value.stdout);
    expect(probe.ok).toBe(true);
    if (!probe.ok) return;
    expect(near(probe.value.durationMs, 4000)).toBe(true);
    expect(probe.value.audioCodec).toBe("aac");
  });

  it("finds a scene cut near the two second change from black to the pattern (REQ-SHT-001)", async () => {
    const out = await runFfmpeg({ binary: "ffmpeg", args: sceneArgs(clip), stage: "shots" });
    if (!out.ok) throw new Error(out.error.message);
    const cuts = parseSceneCuts(out.value.stderr);
    expect(cuts.some((c) => near(c, 2000))).toBe(true);
  });

  it("finds the black span and marks it a title-card candidate by its sampled luma (REQ-TIT-001)", async () => {
    const black = await runFfmpeg({
      binary: "ffmpeg",
      args: blackdetectArgs(clip, 1000),
      stage: "title-cards",
    });
    const luma = await runFfmpeg({ binary: "ffmpeg", args: lumaArgs(clip), stage: "title-cards" });
    if (!black.ok || !luma.ok) throw new Error("ffmpeg failed");
    const spans = parseBlackSpans(black.value.stderr, 4000);
    const samples = parseLumaSamples(luma.value.stderr);
    const candidates = titleCardCandidates(spans, samples, 1000);
    expect(candidates.some((c) => near(c.start, 0) && near(c.end, 2000))).toBe(true);
  });

  it("finds the leading silence and returns the tone as speech (REQ-SPC-001, A-05)", async () => {
    const out = await runFfmpeg({
      binary: "ffmpeg",
      args: silencedetectArgs(clip),
      stage: "speech-map",
    });
    if (!out.ok) throw new Error(out.error.message);
    const silences = parseSilenceSpans(out.value.stderr, 4000);
    expect(silences.some((s) => near(s.start, 0) && near(s.end, 2000))).toBe(true);
    const speech = complement(4000, silences);
    expect(speech.some((s) => near(s.start, 2000) && near(s.end, 4000))).toBe(true);
  });
});

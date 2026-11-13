import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ProcessRunner } from "@ghost-narrator/worker";
import type { ToolContext } from "../src/context";
import { runDetectSpeech } from "../src/tools/detectSpeech";
import { TOOLS } from "../src/tools/index";

// REQ-SPC-001, REQ-SPC-002, REQ-SPC-003, REQ-SPC-004, REQ-SPC-007. AC-MCP-3, AC-MCP-4.

const WITH_AUDIO = JSON.stringify({
  format: { format_name: "mov,mp4", duration: "10.000" },
  streams: [
    { codec_type: "video", codec_name: "h264", width: 640, height: 360, avg_frame_rate: "25/1" },
    { codec_type: "audio", codec_name: "aac" },
  ],
});

const WITHOUT_AUDIO = JSON.stringify({
  format: { format_name: "mov,mp4", duration: "10.000" },
  streams: [
    { codec_type: "video", codec_name: "h264", width: 640, height: 360, avg_frame_rate: "25/1" },
  ],
});

interface Recorded {
  file: string;
  args: readonly string[];
}

/** Fake runner. ffprobe returns the probe text. silencedetect returns the silence log. */
function fakeRunner(probe: string, silenceLog: string) {
  const calls: Recorded[] = [];
  const runner: ProcessRunner = async (file, args) => {
    calls.push({ file, args });
    if (file === "ffprobe") return { stdout: probe, stderr: "" };
    if (args.some((a) => a.startsWith("silencedetect="))) {
      return { stdout: "", stderr: silenceLog };
    }
    throw new Error("unexpected call");
  };
  return { runner, calls };
}

function contextWith(workdir: string, runner: ProcessRunner): ToolContext {
  return { workdir, runner, toolTimeoutMs: 60_000 };
}

function bodyOf(result: { content: unknown }): Record<string, unknown> {
  const [part] = result.content as { text: string }[];
  return JSON.parse(part?.text ?? "{}") as Record<string, unknown>;
}

describe("detect_speech", () => {
  let workdir: string;

  beforeAll(() => {
    workdir = mkdtempSync(join(tmpdir(), "pm-speech-"));
    writeFileSync(join(workdir, "clip.mp4"), "x");
  });

  afterAll(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("returns speech as the complement of silence and gaps as the complement of speech (AC-MCP-3)", async () => {
    const { runner } = fakeRunner(
      WITH_AUDIO,
      "[silencedetect @ 0x1] silence_start: 1\n[silencedetect @ 0x1] silence_end: 3 | silence_duration: 2\n",
    );
    const body = bodyOf(
      await runDetectSpeech(
        { path: "clip.mp4", noiseDb: -30, minSilenceMs: 500 },
        contextWith(workdir, runner),
      ),
    );
    expect(body.speech).toEqual([
      { start: 0, end: 1000 },
      { start: 3000, end: 10000 },
    ]);
    expect(body.gaps).toEqual([{ start: 1000, end: 3000 }]);
    expect(body.schemaVersion).toBe(1);
  });

  it("keeps speech spans of any length, including very short ones (SA-011)", async () => {
    const { runner } = fakeRunner(
      WITH_AUDIO,
      "[silencedetect @ 0x1] silence_start: 0.1\n[silencedetect @ 0x1] silence_end: 9.9 | silence_duration: 9.8\n",
    );
    const body = bodyOf(
      await runDetectSpeech(
        { path: "clip.mp4", noiseDb: -30, minSilenceMs: 500 },
        contextWith(workdir, runner),
      ),
    );
    expect(body.speech).toEqual([
      { start: 0, end: 100 },
      { start: 9900, end: 10000 },
    ]);
  });

  it("returns one gap covering the clip when the file has no audio stream (AC-MCP-4)", async () => {
    const { runner, calls } = fakeRunner(WITHOUT_AUDIO, "");
    const body = bodyOf(
      await runDetectSpeech(
        { path: "clip.mp4", noiseDb: -30, minSilenceMs: 500 },
        contextWith(workdir, runner),
      ),
    );
    expect(body.speech).toEqual([]);
    expect(body.gaps).toEqual([{ start: 0, end: 10000 }]);
    expect(calls.some((c) => c.args.some((a) => a.startsWith("silencedetect=")))).toBe(false);
  });

  it("passes the noise floor and minimum silence to silencedetect", async () => {
    const { runner, calls } = fakeRunner(WITH_AUDIO, "");
    const body = bodyOf(
      await runDetectSpeech(
        { path: "clip.mp4", noiseDb: -40, minSilenceMs: 800 },
        contextWith(workdir, runner),
      ),
    );
    const filter = calls.flatMap((c) => c.args).find((a) => a.startsWith("silencedetect="));
    expect(filter).toBe("silencedetect=noise=-40dB:d=0.800");
    expect(body).toMatchObject({ noiseDb: -40, minSilenceMs: 800 });
  });

  it("uses the defaults -30 dB and 500 ms through the registry", async () => {
    const { runner, calls } = fakeRunner(WITH_AUDIO, "");
    const spec = TOOLS.detect_speech;
    const result = await spec?.execute({ path: "clip.mp4" }, contextWith(workdir, runner));
    expect(result?.isError).toBeUndefined();
    const filter = calls.flatMap((c) => c.args).find((a) => a.startsWith("silencedetect="));
    expect(filter).toBe("silencedetect=noise=-30dB:d=0.500");
  });

  it("rejects a noise floor outside -60 to -10 dB before running ffmpeg", async () => {
    const { runner, calls } = fakeRunner(WITH_AUDIO, "");
    const spec = TOOLS.detect_speech;
    const result = await spec?.execute(
      { path: "clip.mp4", noiseDb: 5 },
      contextWith(workdir, runner),
    );
    expect(bodyOf(result ?? { content: [] })).toMatchObject({ error: { code: "E_VALIDATION" } });
    expect(calls).toHaveLength(0);
  });

  it("returns E_VALIDATION for a path outside the working directory", async () => {
    const { runner, calls } = fakeRunner(WITH_AUDIO, "");
    const body = bodyOf(
      await runDetectSpeech(
        { path: "/etc/hostname", noiseDb: -30, minSilenceMs: 500 },
        contextWith(workdir, runner),
      ),
    );
    expect(body).toMatchObject({ error: { code: "E_VALIDATION" } });
    expect(calls).toHaveLength(0);
  });
});

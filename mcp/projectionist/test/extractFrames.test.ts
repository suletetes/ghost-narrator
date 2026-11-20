import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ProcessRunner } from "@ghost-narrator/worker";
import type { ToolContext } from "../src/context";
import { frameHash, FRAME_ROOT, runExtractFrames } from "../src/tools/extractFrames";
import { TOOLS } from "../src/tools/index";

// REQ-SHT-004, REQ-SEC-009. AC-MCP-5, AC-MCP-6, AC-MCP-15.

const PROBE_10S = JSON.stringify({
  format: { format_name: "mov,mp4", duration: "10.000" },
  streams: [
    { codec_type: "video", codec_name: "h264", width: 640, height: 360, avg_frame_rate: "25/1" },
  ],
});

// Shots from these cuts with the default window: [0,2000), [2000,6000), [6000,10000).
const SCENES =
  "[Parsed_showinfo_1 @ 0x1] n: 0 pts_time:2.000 x\n[Parsed_showinfo_1 @ 0x1] n: 1 pts_time:6.000 x\n";

/**
 * Fake runner. ffprobe returns the probe text. Scene detection returns the scene log. A frame call
 * writes a small file at the output path, as ffmpeg would, so the test can check where it went.
 */
function fakeRunner(scenes: string = SCENES) {
  const calls: { file: string; args: readonly string[] }[] = [];
  const runner: ProcessRunner = async (file, args) => {
    calls.push({ file, args });
    if (file === "ffprobe") return { stdout: PROBE_10S, stderr: "" };
    if (args.includes("-frames:v")) {
      writeFileSync(args[args.length - 1] as string, "jpeg");
      return { stdout: "", stderr: "" };
    }
    if (args.some((a) => a.startsWith("select="))) return { stdout: "", stderr: scenes };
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

describe("extract_frames", () => {
  let workdir: string;

  beforeAll(() => {
    workdir = mkdtempSync(join(tmpdir(), "pm-frames-"));
    mkdirSync(join(workdir, "media"), { recursive: true });
    writeFileSync(join(workdir, "media", "clip.mp4"), "x");
  });

  afterAll(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("writes one frame per time under WORKDIR/.projectionist/out/<hash>/ (AC-MCP-5)", async () => {
    const { runner } = fakeRunner();
    const body = bodyOf(
      await runExtractFrames(
        { path: "media/clip.mp4", times: [1000, 4000], maxWidth: 640 },
        contextWith(workdir, runner),
      ),
    );
    const frames = body.frames as { timeMs: number; path: string }[];
    expect(frames.map((f) => f.timeMs)).toEqual([1000, 4000]);
    const hash = body.hash as string;
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    for (const frame of frames) {
      expect(frame.path.startsWith(`${FRAME_ROOT}/${hash}/`)).toBe(true);
      expect(existsSync(join(workdir, frame.path))).toBe(true);
    }
  });

  it("writes one frame and one record when the same time is requested twice (BUG-045)", async () => {
    const { runner, calls } = fakeRunner();
    const body = bodyOf(
      await runExtractFrames(
        { path: "media/clip.mp4", times: [1000, 1000], maxWidth: 640 },
        contextWith(workdir, runner),
      ),
    );
    expect((body.frames as { timeMs: number }[]).map((f) => f.timeMs)).toEqual([1000]);
    expect(calls.filter((c) => c.args.includes("-frames:v"))).toHaveLength(1);
  });

  it("names the output folder with the SHA-256 of the input path and the sorted times (N-20)", () => {
    const expected = createHash("sha256").update("/clip.mp4\n1000,4000").digest("hex");
    expect(frameHash("/clip.mp4", [4000, 1000])).toBe(expected);
    expect(frameHash("/clip.mp4", [1000, 4000])).toBe(expected);
  });

  it("scales the frame to the requested maximum width", async () => {
    const { runner, calls } = fakeRunner();
    await runExtractFrames(
      { path: "media/clip.mp4", times: [1000], maxWidth: 320 },
      contextWith(workdir, runner),
    );
    const frame = calls.find((c) => c.args.includes("-frames:v"));
    expect(frame?.args).toContain("scale=w='min(320,iw)':h=-2");
  });

  it("maps shot ids to the keyframe of each shot (the midpoint)", async () => {
    const { runner } = fakeRunner();
    const body = bodyOf(
      await runExtractFrames(
        { path: "media/clip.mp4", shotIds: ["shot-2"], maxWidth: 640 },
        contextWith(workdir, runner),
      ),
    );
    expect(body.frames).toMatchObject([{ timeMs: 4000, shotId: "shot-2" }]);
  });

  it("returns E_VALIDATION naming the index of a time at or after the clip duration (AC-MCP-15)", async () => {
    const { runner, calls } = fakeRunner();
    const body = bodyOf(
      await runExtractFrames(
        { path: "media/clip.mp4", times: [1000, 10000], maxWidth: 640 },
        contextWith(workdir, runner),
      ),
    );
    expect(body).toMatchObject({ error: { code: "E_VALIDATION" } });
    expect((body.error as { message: string }).message).toContain("times[1]");
    expect(calls.some((c) => c.args.includes("-frames:v"))).toBe(false);
  });

  it("returns E_NOT_FOUND for a shot id that matches no shot (AC-MCP-15)", async () => {
    const { runner } = fakeRunner();
    const body = bodyOf(
      await runExtractFrames(
        { path: "media/clip.mp4", shotIds: ["shot-9"], maxWidth: 640 },
        contextWith(workdir, runner),
      ),
    );
    expect(body).toMatchObject({ error: { code: "E_NOT_FOUND" } });
  });

  it("returns E_VALIDATION for more than 50 times in one call (AC-MCP-6)", async () => {
    const { runner } = fakeRunner();
    const spec = TOOLS.extract_frames;
    const times = Array.from({ length: 51 }, (_, i) => i);
    const result = await spec?.execute(
      { path: "media/clip.mp4", times },
      contextWith(workdir, runner),
    );
    expect(bodyOf(result ?? { content: [] })).toMatchObject({ error: { code: "E_VALIDATION" } });
  });

  it("returns E_FFMPEG with no path when a frame call fails", async () => {
    const failing: ProcessRunner = async (file) => {
      if (file === "ffprobe") return { stdout: PROBE_10S, stderr: "" };
      throw new Error(`cannot write ${workdir}`);
    };
    const body = bodyOf(
      await runExtractFrames(
        { path: "media/clip.mp4", times: [1000], maxWidth: 640 },
        contextWith(workdir, failing),
      ),
    );
    expect(body).toMatchObject({ error: { code: "E_FFMPEG" } });
    expect(JSON.stringify(body)).not.toContain(workdir);
  });

  it("refuses a path outside the working directory and writes nothing", async () => {
    const { runner } = fakeRunner();
    const body = bodyOf(
      await runExtractFrames(
        { path: "../clip.mp4", times: [1000], maxWidth: 640 },
        contextWith(workdir, runner),
      ),
    );
    expect(body).toMatchObject({ error: { code: "E_VALIDATION" } });
    expect(readFileSync(join(workdir, "media", "clip.mp4"), "utf8")).toBe("x");
  });
});

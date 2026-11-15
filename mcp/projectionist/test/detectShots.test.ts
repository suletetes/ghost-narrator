import { mkdtempSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { binaryAvailable, type ProcessRunner } from "@ghost-narrator/worker";
import type { ToolContext } from "../src/context";
import { TOOLS } from "../src/tools/index";
import { runDetectShots } from "../src/tools/detectShots";
import { buildShots, mergeCuts } from "@ghost-narrator/core/src/shots";

// REQ-SHT-001, REQ-SHT-002, REQ-SHT-003, REQ-SHT-005, REQ-SHT-006, REQ-SHT-007. AC-MCP-1, AC-MCP-2.

const PROBE_10S = JSON.stringify({
  format: { format_name: "mov,mp4", duration: "10.000" },
  streams: [
    {
      codec_type: "video",
      codec_name: "h264",
      width: 640,
      height: 360,
      avg_frame_rate: "25/1",
      r_frame_rate: "25/1",
    },
  ],
});

const SCENES =
  "[Parsed_showinfo_1 @ 0x1] n: 0 pts_time:2.000 x\n[Parsed_showinfo_1 @ 0x1] n: 1 pts_time:2.500 x\n[Parsed_showinfo_1 @ 0x1] n: 2 pts_time:6.000 x\n";

/** A runner that answers ffprobe and the scene stage from fixed text, and records each call. */
function fakeRunner(probe: string, scenes: string) {
  const calls: { file: string; args: readonly string[] }[] = [];
  const runner: ProcessRunner = async (file, args) => {
    calls.push({ file, args });
    if (file === "ffprobe") return { stdout: probe, stderr: "" };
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

/** Creating a symbolic link needs a privilege on Windows. Tests that need one skip when it is missing. */
const CAN_SYMLINK = ((): boolean => {
  const dir = mkdtempSync(join(tmpdir(), "symlink-probe-"));
  try {
    writeFileSync(join(dir, "a"), "x");
    symlinkSync(join(dir, "a"), join(dir, "b"));
    return true;
  } catch {
    return false;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
})();

describe("detect_shots", () => {
  let workdir: string;

  beforeAll(() => {
    workdir = mkdtempSync(join(tmpdir(), "pm-shots-"));
    writeFileSync(join(workdir, "clip.mp4"), "x");
    if (CAN_SYMLINK) symlinkSync(join(workdir, "clip.mp4"), join(workdir, "clip-link.mp4"));
  });

  afterAll(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("merges cuts closer than the window and returns shots covering the clip (AC-MCP-1)", async () => {
    const { runner } = fakeRunner(PROBE_10S, SCENES);
    const result = await runDetectShots(
      { path: "clip.mp4", threshold: 0.25, mergeWindowMs: 1000 },
      contextWith(workdir, runner),
    );
    expect(result.isError).toBeUndefined();
    const body = bodyOf(result);
    expect(body.schemaVersion).toBe(1);
    expect(body.shots).toEqual([
      { id: "shot-1", index: 0, start: 0, end: 2000 },
      { id: "shot-2", index: 1, start: 2000, end: 6000 },
      { id: "shot-3", index: 2, start: 6000, end: 10000 },
    ]);
  });

  it("echoes the threshold and merge window it used (AC-MCP-2)", async () => {
    const { runner } = fakeRunner(PROBE_10S, SCENES);
    const body = bodyOf(
      await runDetectShots(
        { path: "clip.mp4", threshold: 0.4, mergeWindowMs: 0 },
        contextWith(workdir, runner),
      ),
    );
    expect(body.threshold).toBe(0.4);
    expect(body.mergeWindowMs).toBe(0);
    expect(body.durationMs).toBe(10000);
  });

  it("passes the requested threshold to ffmpeg scene detection", async () => {
    const { runner, calls } = fakeRunner(PROBE_10S, SCENES);
    await runDetectShots(
      { path: "clip.mp4", threshold: 0.4, mergeWindowMs: 1000 },
      contextWith(workdir, runner),
    );
    const scene = calls.find((c) => c.file === "ffmpeg");
    expect(scene?.args.some((a) => a.includes("gt(scene,0.4)"))).toBe(true);
  });

  it("returns one shot when there are no cuts", async () => {
    const { runner } = fakeRunner(PROBE_10S, "");
    const body = bodyOf(
      await runDetectShots(
        { path: "clip.mp4", threshold: 0.25, mergeWindowMs: 1000 },
        contextWith(workdir, runner),
      ),
    );
    expect(body.shots).toEqual([{ id: "shot-1", index: 0, start: 0, end: 10000 }]);
  });

  it.skipIf(!CAN_SYMLINK)(
    "accepts a symbolic link that stays inside the working directory",
    async () => {
      const { runner } = fakeRunner(PROBE_10S, "");
      const result = await runDetectShots(
        { path: "clip-link.mp4", threshold: 0.25, mergeWindowMs: 1000 },
        contextWith(workdir, runner),
      );
      expect(result.isError).toBeUndefined();
    },
  );

  it("returns E_VALIDATION for a path outside the working directory and runs no ffmpeg", async () => {
    const { runner, calls } = fakeRunner(PROBE_10S, SCENES);
    const result = await runDetectShots(
      { path: "../clip.mp4", threshold: 0.25, mergeWindowMs: 1000 },
      contextWith(workdir, runner),
    );
    expect(result.isError).toBe(true);
    expect(bodyOf(result)).toMatchObject({ error: { code: "E_VALIDATION" } });
    expect(calls).toHaveLength(0);
  });

  it("returns E_NOT_FOUND for a missing file inside the working directory", async () => {
    const { runner } = fakeRunner(PROBE_10S, SCENES);
    const body = bodyOf(
      await runDetectShots(
        { path: "missing.mp4", threshold: 0.25, mergeWindowMs: 1000 },
        contextWith(workdir, runner),
      ),
    );
    expect(body).toMatchObject({ error: { code: "E_NOT_FOUND" } });
  });

  it("maps an ffmpeg failure to E_FFMPEG with no path or stack in the message", async () => {
    const failing: ProcessRunner = async () => {
      throw new Error(`boom at ${workdir}`);
    };
    const result = await runDetectShots(
      { path: "clip.mp4", threshold: 0.25, mergeWindowMs: 1000 },
      contextWith(workdir, failing),
    );
    const body = bodyOf(result);
    expect(body).toMatchObject({ error: { code: "E_FFMPEG" } });
    expect(JSON.stringify(body)).not.toContain(workdir);
    expect(JSON.stringify(body)).not.toContain("boom");
  });

  it("returns E_INGEST_UNSUPPORTED when the clip has no duration", async () => {
    const noDuration = JSON.stringify({
      format: { format_name: "mp4" },
      streams: [
        { codec_type: "video", codec_name: "h264", width: 2, height: 2, avg_frame_rate: "1/1" },
      ],
    });
    const { runner } = fakeRunner(noDuration, SCENES);
    const body = bodyOf(
      await runDetectShots(
        { path: "clip.mp4", threshold: 0.25, mergeWindowMs: 1000 },
        contextWith(workdir, runner),
      ),
    );
    expect(body).toMatchObject({ error: { code: "E_INGEST_UNSUPPORTED" } });
  });

  it("is registered as a tool and rejects a threshold outside 0.05 to 0.9 before running", async () => {
    const { runner, calls } = fakeRunner(PROBE_10S, SCENES);
    const spec = TOOLS.detect_shots;
    expect(spec).toBeDefined();
    const result = await spec?.execute(
      { path: "clip.mp4", threshold: 0.99 },
      contextWith(workdir, runner),
    );
    expect(bodyOf(result ?? { content: [] })).toMatchObject({ error: { code: "E_VALIDATION" } });
    expect(calls).toHaveLength(0);
  });
});

describe("shot coverage property (AC-MCP-1)", () => {
  it("shots cover [0, duration) with no gap and no overlap for any cut list", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 20_000 }), { maxLength: 60 }),
        fc.integer({ min: 1, max: 20_000 }),
        fc.integer({ min: 0, max: 3000 }),
        (cuts, duration, window) => {
          const shots = buildShots(mergeCuts(cuts, window), duration);
          expect(shots[0]?.start).toBe(0);
          expect(shots[shots.length - 1]?.end).toBe(duration);
          for (let i = 1; i < shots.length; i++) {
            expect(shots[i]?.start).toBe(shots[i - 1]?.end);
          }
        },
      ),
      { numRuns: 300 },
    );
  });
});

const ffmpegReady = binaryAvailable("ffmpeg") && binaryAvailable("ffprobe");

describe("detect_shots on a real clip", () => {
  it.skipIf(!ffmpegReady)(
    "finds the cut in a generated two-scene clip (skipped unless ffmpeg and ffprobe are installed)",
    async () => {
      const workdir = mkdtempSync(join(tmpdir(), "pm-real-shots-"));
      try {
        // Two colour scenes of one second each, so the scene score jumps at 1000 ms.
        execFileSync(
          "ffmpeg",
          [
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=c=red:size=160x120:rate=10:duration=1",
            "-f",
            "lavfi",
            "-i",
            "color=c=blue:size=160x120:rate=10:duration=1",
            "-filter_complex",
            "[0][1]concat=n=2:v=1:a=0",
            "-y",
            join(workdir, "two-scenes.mp4"),
          ],
          { stdio: "ignore" },
        );
        const { createContext } = await import("../src/index");
        const context = await createContext({ workdir });
        const body = bodyOf(
          await runDetectShots(
            { path: "two-scenes.mp4", threshold: 0.25, mergeWindowMs: 1000 },
            context,
          ),
        );
        expect((body.shots as unknown[]).length).toBeGreaterThanOrEqual(2);
      } finally {
        rmSync(workdir, { recursive: true, force: true });
      }
    },
  );
});

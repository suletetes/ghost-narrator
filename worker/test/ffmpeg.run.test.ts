import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  binaryAvailable,
  FFMPEG_TIMEOUT_MS,
  runFfmpeg,
  type ProcessRunner,
} from "../src/ffmpeg/run";

// AC-WRK-1 and AC-WRK-2. The runner is injected, so these tests do not start a program.

function scripted(results: Array<"fail" | "ok">): { runner: ProcessRunner; calls: unknown[][] } {
  const calls: unknown[][] = [];
  let index = 0;
  const runner: ProcessRunner = async (file, args, timeoutMs) => {
    calls.push([file, [...args], timeoutMs]);
    const step = results[index++] ?? "ok";
    if (step === "fail") throw new Error("exit 1 with /secret/path in the message");
    return { stdout: "", stderr: "done" };
  };
  return { runner, calls };
}

describe("runFfmpeg (AC-WRK-1, AC-WRK-2, REQ-SEC-009, REQ-SHT-006)", () => {
  it("passes the argument array and the 120 second timeout to the runner", async () => {
    const { runner, calls } = scripted(["ok"]);
    const args = ["-i", "/tmp/work/source.mp4", "-f", "null", "-"];
    const r = await runFfmpeg({ binary: "ffmpeg", args, stage: "shots" }, runner);
    expect(r).toEqual({ ok: true, value: { stdout: "", stderr: "done" } });
    expect(calls).toEqual([["ffmpeg", args, FFMPEG_TIMEOUT_MS]]);
    expect(FFMPEG_TIMEOUT_MS).toBe(120_000);
  });

  it("retries once after a failure and then succeeds", async () => {
    const { runner, calls } = scripted(["fail", "ok"]);
    const r = await runFfmpeg({ binary: "ffprobe", args: ["-version"], stage: "probe" }, runner);
    expect(r.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("returns E_FFMPEG with the stage name after the retry also fails, and leaks no path", async () => {
    const { runner, calls } = scripted(["fail", "fail"]);
    const r = await runFfmpeg(
      { binary: "ffmpeg", args: ["-version"], stage: "title-cards" },
      runner,
    );
    expect(calls).toHaveLength(2);
    expect(r).toEqual({
      ok: false,
      error: {
        code: "E_FFMPEG",
        message: "title-cards failed: ffmpeg exited with an error or timed out.",
      },
    });
    expect(JSON.stringify(r)).not.toContain("/secret/path");
  });

  it("never runs more than two attempts", async () => {
    const { runner, calls } = scripted(["fail", "fail", "ok"]);
    await runFfmpeg({ binary: "ffmpeg", args: [], stage: "silence" }, runner);
    expect(calls).toHaveLength(2);
  });

  it("forwards the abort signal and does not retry once it is aborted (audit finding 4)", async () => {
    const seen: Array<AbortSignal | undefined> = [];
    let calls = 0;
    const runner: ProcessRunner = async (_file, _args, _timeoutMs, signal) => {
      calls += 1;
      seen.push(signal);
      throw new Error("aborted");
    };
    const controller = new AbortController();
    controller.abort();
    const r = await runFfmpeg(
      { binary: "ffmpeg", args: [], stage: "shots" },
      runner,
      FFMPEG_TIMEOUT_MS,
      controller.signal,
    );
    expect(calls).toBe(1);
    expect(r.ok).toBe(false);
    expect(seen[0]).toBe(controller.signal);
  });
});

describe("binaryAvailable probe (AC-WRK-1, REQ-SEC-009)", () => {
  let dir = "";
  let savedPath = "";

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "gn-probe-"));
    savedPath = process.env.PATH ?? "";
    // The stub directory goes first, so its program is the one found.
    process.env.PATH = `${dir}${delimiter}${savedPath}`;
  });

  afterEach(async () => {
    process.env.PATH = savedPath;
    await rm(dir, { recursive: true, force: true });
  });

  async function stub(name: string, script: string): Promise<void> {
    await writeFile(join(dir, name), script);
    await chmod(join(dir, name), 0o755);
  }

  it.skipIf(process.platform === "win32")(
    "reports a program that answers -version with exit 0 as available",
    async () => {
      await stub("ffmpeg", "#!/bin/sh\nexit 0\n");
      expect(binaryAvailable("ffmpeg")).toBe(true);
    },
  );

  it.skipIf(process.platform === "win32")(
    "gives up on a program that does not answer in time, and reports it missing",
    async () => {
      await stub("ffprobe", "#!/bin/sh\nsleep 3\n");
      const started = Date.now();
      expect(binaryAvailable("ffprobe", 200)).toBe(false);
      expect(Date.now() - started).toBeLessThan(2500);
    },
  );
});

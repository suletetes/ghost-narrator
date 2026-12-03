import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ProcessRunner } from "@ghost-narrator/worker";
import { resolveCatalogId } from "../src/catalog";
import type { ToolContext } from "../src/context";
import { guardCall, success } from "../src/errors";
import { resolveInside } from "../src/sandbox";
import {
  MAX_PAID_CALLS_PER_TOOL_CALL,
  MAX_SHOTS_PER_CALL,
  MAX_TITLE_CARD_CANDIDATES,
} from "../src/schemas";
import { runDetectShots } from "../src/tools/detectShots";
import {
  evictOldOutputs,
  frameJpegArgs,
  FRAME_ROOT,
  runExtractFrames,
} from "../src/tools/extractFrames";
import { runReadTitleCards } from "../src/tools/readTitleCards";

// Regressions for the 2026-11-21 audit of the Projectionist MCP server.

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

function bodyOf(result: { content: unknown }): Record<string, unknown> {
  const [part] = result.content as { text: string }[];
  return JSON.parse(part?.text ?? "{}") as Record<string, unknown>;
}

/** True when a file symbolic link can be created (needs a privilege on Windows). */
const CAN_FILE_SYMLINK = ((): boolean => {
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

/** True when a directory junction can be created (no privilege needed on Windows). */
const CAN_JUNCTION = ((): boolean => {
  const dir = mkdtempSync(join(tmpdir(), "junction-probe-"));
  try {
    const target = join(dir, "target");
    mkdirSync(target, { recursive: true });
    symlinkSync(target, join(dir, "link"), "junction");
    return true;
  } catch {
    return false;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
})();

describe("output paths are symlink-safe (audit #1)", () => {
  let root: string;
  let workdir: string;

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "pm-audit-out-"));
    workdir = join(root, "work");
    mkdirSync(join(workdir, "media"), { recursive: true });
    writeFileSync(join(workdir, "media", "clip.mp4"), "x");
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("does not pass -y to ffmpeg for a frame", () => {
    expect(frameJpegArgs("/a.mp4", 1000, "/out.jpg", 640)).not.toContain("-y");
  });

  it.skipIf(!CAN_JUNCTION)(
    "refuses an output directory reached through a junction to outside workdir",
    async () => {
      const outside = join(root, "outside");
      mkdirSync(outside, { recursive: true });
      mkdirSync(join(workdir, FRAME_ROOT.split("/")[0] as string), { recursive: true });
      symlinkSync(outside, join(workdir, FRAME_ROOT), "junction");
      const calls: string[] = [];
      const runner: ProcessRunner = async (file, args) => {
        calls.push(file);
        if (file === "ffprobe") return { stdout: PROBE_10S, stderr: "" };
        throw new Error(`unexpected ffmpeg call: ${file} ${args.join(" ")}`);
      };
      const body = bodyOf(
        await runExtractFrames(
          { path: "media/clip.mp4", times: [1000], maxWidth: 640 },
          { workdir, runner, toolTimeoutMs: 60_000 },
        ),
      );
      expect(body).toMatchObject({ error: { code: "E_VALIDATION" } });
      expect(calls).toEqual(["ffprobe"]);
      expect(existsSync(join(outside, "1000.jpg"))).toBe(false);
    },
  );
});

describe("work is capped and cancellation is checked (audit #2)", () => {
  let workdir: string;

  beforeAll(() => {
    workdir = mkdtempSync(join(tmpdir(), "pm-audit-caps-"));
    writeFileSync(join(workdir, "clip.mp4"), "x");
  });

  afterAll(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  function manyScenes(): string {
    return Array.from(
      { length: 3_000 },
      (_, i) => `[Parsed_showinfo_1 @ 0x1] n: ${i} pts_time:${(i + 1) * 0.2} x`,
    ).join("\n");
  }

  it("caps the number of shots returned for a log with thousands of cuts", async () => {
    const longProbe = JSON.stringify({
      format: { format_name: "mov,mp4", duration: "1000000" },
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
    const runner: ProcessRunner = async (file, args) => {
      if (file === "ffprobe") return { stdout: longProbe, stderr: "" };
      if (args.some((a) => a.startsWith("select="))) return { stdout: "", stderr: manyScenes() };
      throw new Error("unexpected call");
    };
    const body = bodyOf(
      await runDetectShots(
        { path: "clip.mp4", threshold: 0.25, mergeWindowMs: 0 },
        { workdir, runner, toolTimeoutMs: 60_000 },
      ),
    );
    expect((body.shots as unknown[]).length).toBeLessThanOrEqual(MAX_SHOTS_PER_CALL);
  });

  it("caps title-card candidates and paid reads per call", async () => {
    const spans = Array.from(
      { length: 60 },
      (_, i) =>
        `[blackdetect @ 0x1] black_start:${i * 3} black_end:${i * 3 + 2.5} black_duration:2.5`,
    ).join("\n");
    const samples = Array.from({ length: 60 }, (_, i) => {
      const s = i * 3 + 1;
      return (
        `[Parsed_metadata_2 @ 0x1] frame:${Math.round(s * 2)} pts:0 pts_time:${s}\n` +
        "[Parsed_metadata_2 @ 0x1] lavfi.signalstats.YAVG=5"
      );
    }).join("\n");
    let reads = 0;
    const runner: ProcessRunner = async (file, args) => {
      if (file === "ffprobe") return { stdout: PROBE_10S, stderr: "" };
      if (args.includes("-frames:v")) {
        writeFileSync(args[args.length - 1] as string, "jpeg");
        return { stdout: "", stderr: "" };
      }
      if (args.some((a) => a.startsWith("blackdetect="))) return { stdout: "", stderr: spans };
      if (args.some((a) => a.includes("signalstats"))) return { stdout: "", stderr: samples };
      throw new Error("unexpected call");
    };
    const context: ToolContext = {
      workdir,
      runner,
      toolTimeoutMs: 60_000,
      cardReader: {
        readCard: async () => {
          reads += 1;
          return { ok: true, value: { text: "CARD" } };
        },
      },
    };
    const body = bodyOf(await runReadTitleCards({ path: "clip.mp4", blackMinMs: 1000 }, context));
    expect((body.cards as unknown[]).length).toBeLessThanOrEqual(MAX_TITLE_CARD_CANDIDATES);
    expect(reads).toBeLessThanOrEqual(MAX_PAID_CALLS_PER_TOOL_CALL);
  });

  it("starts no paid read when the call is already aborted", async () => {
    let reads = 0;
    const controller = new AbortController();
    controller.abort();
    const runner: ProcessRunner = async () => ({ stdout: PROBE_10S, stderr: "" });
    const context: ToolContext = {
      workdir,
      runner,
      toolTimeoutMs: 60_000,
      signal: controller.signal,
      cardReader: {
        readCard: async () => {
          reads += 1;
          return { ok: true, value: { text: "CARD" } };
        },
      },
    };
    const body = bodyOf(await runReadTitleCards({ path: "clip.mp4", blackMinMs: 1000 }, context));
    expect(body).toMatchObject({ error: { code: "E_FFMPEG" } });
    expect(reads).toBe(0);
  });
});

describe("scratch directory fails closed (audit #3/#4)", () => {
  it("returns E_INTERNAL from guardCall when mkdtemp fails", async () => {
    const realTemp = tmpdir();
    const originalTemp = process.env.TEMP;
    const originalTmp = process.env.TMP;
    const originalTmpDir = process.env.TMPDIR;
    try {
      const missing = join(realTemp, `missing-${Date.now()}`);
      // Windows reads TEMP/TMP; POSIX reads TMPDIR. Set all three so mkdtemp fails everywhere.
      process.env.TEMP = missing;
      process.env.TMP = missing;
      process.env.TMPDIR = missing;
      const result = await guardCall(async () => success({ ok: 1 }), 1000);
      expect(bodyOf(result)).toMatchObject({ error: { code: "E_INTERNAL" } });
    } finally {
      if (originalTemp === undefined) delete process.env.TEMP;
      else process.env.TEMP = originalTemp;
      if (originalTmp === undefined) delete process.env.TMP;
      else process.env.TMP = originalTmp;
      if (originalTmpDir === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = originalTmpDir;
    }
  });

  it("refuses an empty scratch directory instead of returning an unpinned path", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "pm-audit-empty-scratch-"));
    try {
      writeFileSync(join(workdir, "clip.mp4"), "x");
      const result = await resolveInside(workdir, "clip.mp4", "");
      expect(result.ok ? "" : result.error.code).toBe("E_INTERNAL");
    } finally {
      rmSync(workdir, { recursive: true, force: true });
    }
  });
});

describe("deadline cleanup waits for in-flight work (audit #5)", () => {
  it("does not remove the scratch directory until the attempt settles", async () => {
    let scratch = "";
    let sawScratchAfterAbort = false;
    let finish: (() => void) | undefined;
    const workDone = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const result = await guardCall(async (signal, dir) => {
      scratch = dir;
      await new Promise<void>((resolve) => {
        signal.addEventListener(
          "abort",
          () => {
            setTimeout(() => {
              sawScratchAfterAbort = existsSync(dir);
              writeFileSync(join(dir, "late.txt"), "x");
              finish?.();
              resolve();
            }, 30);
          },
          { once: true },
        );
      });
      return success({ late: true });
    }, 15);
    expect(bodyOf(result)).toMatchObject({ error: { code: "E_FFMPEG" } });
    expect(sawScratchAfterAbort).toBe(false);
    await workDone;
    expect(sawScratchAfterAbort).toBe(true);
    // Cleanup is deliberately deferred until after the client has been answered. Poll because a
    // recursive rm on Windows is not instantaneous.
    const deadline = Date.now() + 2000;
    while (existsSync(scratch) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(existsSync(scratch)).toBe(false);
  });
});

describe("frame outputs are bounded (audit #6)", () => {
  it("evicts the oldest call folder when the output root exceeds the byte cap", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "pm-audit-evict-"));
    try {
      const root = join(workdir, FRAME_ROOT);
      mkdirSync(join(root, "old"), { recursive: true });
      mkdirSync(join(root, "new"), { recursive: true });
      writeFileSync(join(root, "old", "a.jpg"), "12345");
      writeFileSync(join(root, "new", "b.jpg"), "12345");
      const past = new Date(Date.now() - 100_000);
      utimesSync(join(root, "old", "a.jpg"), past, past);
      await evictOldOutputs(workdir, 6);
      expect(existsSync(join(root, "old"))).toBe(false);
      expect(existsSync(join(root, "new", "b.jpg"))).toBe(true);
    } finally {
      rmSync(workdir, { recursive: true, force: true });
    }
  });
});

describe("probed dimensions are capped before rendering (audit #7)", () => {
  it("rejects an extreme probed size without running a frame stage", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "pm-audit-dims-"));
    try {
      writeFileSync(join(workdir, "clip.mp4"), "x");
      const extreme = JSON.stringify({
        format: { format_name: "mov,mp4", duration: "10.000" },
        streams: [
          {
            codec_type: "video",
            codec_name: "h264",
            width: 100_000,
            height: 100_000,
            avg_frame_rate: "25/1",
          },
        ],
      });
      let frames = 0;
      const runner: ProcessRunner = async (file, args) => {
        if (file === "ffprobe") return { stdout: extreme, stderr: "" };
        if (args.includes("-frames:v")) frames += 1;
        throw new Error("unexpected call");
      };
      const body = bodyOf(
        await runExtractFrames(
          { path: "clip.mp4", times: [1000], maxWidth: 640 },
          { workdir, runner, toolTimeoutMs: 60_000 },
        ),
      );
      expect(body).toMatchObject({ error: { code: "E_VALIDATION" } });
      expect(frames).toBe(0);
    } finally {
      rmSync(workdir, { recursive: true, force: true });
    }
  });
});

describe("catalog is validated before it is read (audit #8)", () => {
  it.skipIf(!CAN_FILE_SYMLINK)(
    "does not read a CATALOG.json linked outside published/",
    async () => {
      const root = mkdtempSync(join(tmpdir(), "pm-audit-catalog-"));
      try {
        const workdir = join(root, "work");
        const outside = join(root, "outside");
        mkdirSync(join(workdir, "published"), { recursive: true });
        mkdirSync(outside, { recursive: true });
        writeFileSync(
          join(outside, "CATALOG.json"),
          JSON.stringify({ "demo-clip": "../secret.mp4" }),
        );
        symlinkSync(join(outside, "CATALOG.json"), join(workdir, "published", "CATALOG.json"));
        const result = await resolveCatalogId(workdir, "demo-clip");
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error.code).toBe("E_NOT_FOUND");
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  );
});

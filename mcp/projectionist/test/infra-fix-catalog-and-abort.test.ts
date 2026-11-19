import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ConverseClient, ProcessRunner } from "@ghost-narrator/worker";
import { resolveCatalogId } from "../src/catalog";
import type { ToolContext } from "../src/context";
import { cardReaderFromEnv } from "../src/ocr";
import { FRAME_ROOT } from "../src/tools/extractFrames";
import { runReadTitleCards } from "../src/tools/readTitleCards";

// F22: a symlinked published/ must not widen the catalog sandbox.
// F25: the tool deadline signal must reach the reader and the paid Bedrock Converse request.

/**
 * A directory junction does not need elevation on Windows. Plain file symlinks do, so this probe
 * uses the junction form to decide whether the escape test can run.
 */
const CAN_SYMLINK = ((): boolean => {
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

describe("catalog published/ symlink stays inside workdir (F22)", () => {
  let root: string;
  let workdir: string;
  let outside: string;

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "pm-catalog-escape-"));
    workdir = join(root, "work");
    outside = join(root, "outside");
    mkdirSync(workdir, { recursive: true });
    mkdirSync(join(outside, "clips"), { recursive: true });
    writeFileSync(join(outside, "clips", "secret.mp4"), "x");
    writeFileSync(
      join(outside, "CATALOG.json"),
      JSON.stringify({ "demo-clip": "clips/secret.mp4" }),
    );
    if (CAN_SYMLINK) symlinkSync(outside, join(workdir, "published"), "junction");
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it.skipIf(!CAN_SYMLINK)("refuses a published/ link that resolves outside workdir", async () => {
    const result = await resolveCatalogId(workdir, "demo-clip");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("E_VALIDATION");
      expect(result.error.message).not.toContain(outside);
    }
  });
});

const PROBE = JSON.stringify({
  format: { format_name: "mov,mp4", duration: "10.000" },
  streams: [
    {
      codec_type: "video",
      codec_name: "h264",
      width: 640,
      height: 360,
      avg_frame_rate: "25/1",
    },
  ],
});
const BLACK = "[blackdetect @ 0x1] black_start:0 black_end:2.5 black_duration:2.5";
const DARK = [0, 0.5, 1, 1.5, 2, 2.5]
  .map(
    (seconds) =>
      `[Parsed_metadata_2 @ 0x1] frame:${Math.round(seconds * 2)} pts:0 pts_time:${seconds}\n` +
      "[Parsed_metadata_2 @ 0x1] lavfi.signalstats.YAVG=5",
  )
  .join("\n");

function fakeRunner(): ProcessRunner {
  return async (file, args) => {
    if (file === "ffprobe") return { stdout: PROBE, stderr: "" };
    if (args.includes("-frames:v")) {
      writeFileSync(args[args.length - 1] as string, "jpeg");
      return { stdout: "", stderr: "" };
    }
    if (args.some((a) => a.startsWith("blackdetect="))) return { stdout: "", stderr: BLACK };
    if (args.some((a) => a.includes("signalstats"))) return { stdout: "", stderr: DARK };
    throw new Error("unexpected call");
  };
}

function bodyOf(result: { content: unknown }): Record<string, unknown> {
  const [part] = result.content as { text: string }[];
  return JSON.parse(part?.text ?? "{}") as Record<string, unknown>;
}

describe("abort signal reaches the card reader (F25)", () => {
  let workdir: string;

  beforeAll(() => {
    workdir = mkdtempSync(join(tmpdir(), "pm-abort-"));
    mkdirSync(join(workdir, "media"), { recursive: true });
    writeFileSync(join(workdir, "media", "clip.mp4"), "x");
  });

  afterAll(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("passes the guardCall signal into readCard", async () => {
    const controller = new AbortController();
    let seen: AbortSignal | undefined;
    const context: ToolContext = {
      workdir,
      runner: fakeRunner(),
      toolTimeoutMs: 60_000,
      signal: controller.signal,
      cardReader: {
        async readCard(_frame, signal) {
          seen = signal;
          return { ok: true, value: { text: "CARD" } };
        },
      },
    };
    await runReadTitleCards({ path: "media/clip.mp4", blackMinMs: 1000 }, context);
    expect(seen).toBe(controller.signal);
  });

  it("reports the deadline code, not the reader answer, when aborted during the read", async () => {
    const controller = new AbortController();
    const context: ToolContext = {
      workdir,
      runner: fakeRunner(),
      toolTimeoutMs: 60_000,
      signal: controller.signal,
      cardReader: {
        async readCard() {
          controller.abort();
          return { ok: true, value: { text: "CARD" } };
        },
      },
    };
    const body = bodyOf(
      await runReadTitleCards({ path: "media/clip.mp4", blackMinMs: 1000 }, context),
    );
    expect(body.cards).toMatchObject([{ text: "", status: "ocr failed", errorCode: "E_FFMPEG" }]);
    expect(JSON.stringify(body)).not.toContain(workdir);
  });
});

describe("Bedrock Converse request is aborted by the tool signal (F25)", () => {
  let workdir: string;

  beforeAll(() => {
    workdir = mkdtempSync(join(tmpdir(), "pm-converse-abort-"));
    mkdirSync(join(workdir, FRAME_ROOT, "hash"), { recursive: true });
    writeFileSync(join(workdir, FRAME_ROOT, "hash", "card.jpg"), "jpeg");
  });

  afterAll(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("forwards the abort signal to the Converse request", async () => {
    let seen: AbortSignal | undefined;
    let notify: (() => void) | undefined;
    const called = new Promise<void>((resolve) => {
      notify = resolve;
    });
    const client: ConverseClient = {
      converse(_input, options) {
        seen = options.signal;
        notify?.();
        return new Promise(() => {});
      },
    };
    const reader = cardReaderFromEnv(
      { BEDROCK_MODEL_ID: "model-x", AWS_PROFILE: "work" },
      workdir,
      () => client,
    );
    expect(reader).toBeDefined();

    const controller = new AbortController();
    const pending = reader?.readCard("hash/card.jpg", controller.signal);
    await called;
    expect(seen?.aborted).toBe(false);
    controller.abort();
    expect(seen?.aborted).toBe(true);
    // The request is deliberately never answered; there is nothing to await.
    void pending;
  });
});

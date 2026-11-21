import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FakeDrafter } from "../src/drafter/fake";
import { FakeMeasurer } from "../src/measure/fake";
import {
  buildAdapters,
  directoryStore,
  parseLocalArgs,
  reportMarkdown,
  runLocal,
  type LocalAdapters,
} from "../src/local-run";
import { fakeMedia } from "./support/memory";

// The local run drives the real pipeline with a folder store and in-memory state. No AWS call is made here.

let dir = "";

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "gn-local-run-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function fakeAdapters(): LocalAdapters {
  const voiceIds = ["Joanna"];
  return {
    media: fakeMedia().port,
    drafter: () => new FakeDrafter(),
    measurer: (store) => new FakeMeasurer(store, voiceIds),
    modelId: "fake",
    voiceIds,
    mode: "fake",
  };
}

describe("runLocal with fake adapters", () => {
  it("runs every stage, writes the three files and labels the run as fake", async () => {
    const clip = join(dir, "clip.mp4");
    await writeFile(clip, "not a real video, the media port is a fake");
    const out = join(dir, "out");
    const result = await runLocal({ clipPath: clip, outDir: out, live: false }, fakeAdapters());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.mode).toBe("fake");
    expect(result.value.outcome).toBe("done");
    expect(result.value.stages.every((s) => s.state === "done")).toBe(true);
    expect(result.value.counts.shots).toBeGreaterThan(0);
    expect(result.value.counts.cues).toBeGreaterThan(0);
    expect(result.value.clipSha256).toMatch(/^[0-9a-f]{64}$/);
    const markdown = await readFile(join(out, "report.md"), "utf8");
    expect(markdown).toContain("Fake run.");
    expect(markdown).not.toMatch(/\$\d/);
    const analysis = JSON.parse(await readFile(join(out, "analysis.json"), "utf8")) as {
      cues: unknown[];
    };
    expect(analysis.cues.length).toBe(result.value.counts.cues);
  });

  it("refuses a clip that does not exist", async () => {
    const result = await runLocal(
      { clipPath: join(dir, "missing.mp4"), outDir: join(dir, "out"), live: false },
      fakeAdapters(),
    );
    expect(result).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
  });
});

describe("parseLocalArgs", () => {
  it("needs a clip", () => {
    expect(parseLocalArgs([], "2026-11-15")).toMatchObject({ ok: false });
  });

  it("refuses --live without --confirm-cost, because it calls paid services", () => {
    const result = parseLocalArgs(["--clip", "a.mp4", "--live"], "2026-11-15");
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error.message).toContain("--confirm-cost");
  });

  it("defaults the output folder under evidence/runs with the date", () => {
    const result = parseLocalArgs(["--clip", "a.mp4"], "2026-11-15");
    expect(result.ok && result.value.outDir).toBe(join("evidence", "runs", "2026-11-15-local-run"));
  });

  it("refuses an unknown argument", () => {
    expect(parseLocalArgs(["--clip", "a.mp4", "--fast"], "2026-11-15").ok).toBe(false);
  });
});

describe("buildAdapters", () => {
  it("names the missing setting for a live run, and makes no client", () => {
    const none = buildAdapters(true, {});
    expect(none).toMatchObject({ ok: false, error: { message: "AWS_REGION is not set." } });
    const noModel = buildAdapters(true, { AWS_REGION: "us-east-1" });
    expect(noModel).toMatchObject({
      ok: false,
      error: { message: "BEDROCK_MODEL_ID is not set." },
    });
    const noVoice = buildAdapters(true, { AWS_REGION: "us-east-1", BEDROCK_MODEL_ID: "m" });
    expect(noVoice).toMatchObject({ ok: false, error: { message: "POLLY_VOICE_IDS is not set." } });
  });

  it("builds a fake run with no environment at all", () => {
    const result = buildAdapters(false, {});
    expect(result.ok && result.value.mode).toBe("fake");
  });

  it("refuses an unknown Polly voice before building a live measurer (audit finding 10)", () => {
    const result = buildAdapters(true, {
      AWS_REGION: "us-east-1",
      BEDROCK_MODEL_ID: "m",
      POLLY_VOICE_IDS: "Nobody",
    });
    expect(result).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

describe("directoryStore", () => {
  it("stores bytes under the folder and refuses a key that leaves it", async () => {
    const store = directoryStore(join(dir, "objects"));
    await store.putBytes("projects/p/a.bin", new Uint8Array([1, 2, 3]), "application/octet-stream");
    expect(await store.exists("projects/p/a.bin")).toBe(true);
    expect(Array.from((await store.getBytes("projects/p/a.bin")) ?? [])).toEqual([1, 2, 3]);
    expect(await store.getBytes("projects/p/none.bin")).toBeNull();
    await expect(store.putBytes("../escape.bin", new Uint8Array([1]), "x")).rejects.toThrow();
  });
});

describe("reportMarkdown", () => {
  it("says a live report holds no cost figure", () => {
    const text = reportMarkdown({
      mode: "live",
      clipName: "c.mp4",
      clipBytes: 1,
      clipSha256: "0".repeat(64),
      modelId: "m",
      voiceIds: ["Joanna"],
      startedAt: "2026-11-15T00:00:00.000Z",
      wallMs: 5,
      outcome: "done",
      stages: [{ stage: "probe", state: "done", errorCode: null, ms: 3 }],
      counts: { shots: 1, cards: 0, speechSpans: 0, cues: 1, placed: 1, unplaced: 0 },
    });
    expect(text).toContain("Live run.");
    expect(text).toContain("records no cost");
  });
});

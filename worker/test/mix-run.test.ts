import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project } from "../../core/src/index";
import { mixApprovedCues, mixKey, type MixPlan } from "../src/mix";
import type { ProcessRunner } from "../src/ffmpeg/run";
import { memoryStore } from "./support/memory";

// REQ-EXP-006: the audio mix runs in the worker. ffmpeg is replaced by a fake runner. Real ffmpeg
// was not run, because it is not installed in the development environment.

const PROJECT_ID = "0123456789abcdef0123456789abcdef";
const SOURCE_KEY = `uploads/${PROJECT_ID}/source.mp4`;
const CUE_HASH = "a".repeat(64);
const AUDIO_KEY = `audio/${PROJECT_ID}/c1/${CUE_HASH}.mp3`;

const PROJECT: Project = {
  id: PROJECT_ID,
  title: "Clip",
  videoKey: SOURCE_KEY,
  durationMs: 10_000,
  state: "exported",
  createdAt: "2026-11-13T10:00:00.000Z",
};

const PLAN: MixPlan = {
  projectId: PROJECT_ID,
  cues: [{ cueId: "c1", startMs: 2000, endMs: 2900, audioKey: AUDIO_KEY }],
};

let workDir = "";

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "gn-mix-"));
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

/** A fake ffmpeg that writes the output file, which is the last argument, and records each call. */
function fakeFfmpeg(calls: Array<{ file: string; args: readonly string[] }>): ProcessRunner {
  return async (file, args) => {
    calls.push({ file, args });
    await writeFile(args.at(-1) as string, "mixed audio");
    return { stdout: "", stderr: "" };
  };
}

describe("mixApprovedCues (REQ-EXP-006, A-11)", () => {
  it("mixes the approved cues over the source, stores the output and removes its local files", async () => {
    const { store, objects } = memoryStore({
      [SOURCE_KEY]: new TextEncoder().encode("video"),
      [AUDIO_KEY]: new TextEncoder().encode("cue audio"),
    });
    const calls: Array<{ file: string; args: readonly string[] }> = [];
    const r = await mixApprovedCues(
      { getProject: async () => PROJECT, store, workDir, runner: fakeFfmpeg(calls) },
      PLAN,
    );
    expect(r).toEqual({ ok: true, value: { key: mixKey(PROJECT_ID) } });
    expect(new TextDecoder().decode(objects.get(mixKey(PROJECT_ID)) ?? new Uint8Array())).toBe(
      "mixed audio",
    );

    expect(calls).toHaveLength(1);
    expect(calls[0]?.file).toBe("ffmpeg");
    const filter = calls[0]?.args[calls[0].args.indexOf("-filter_complex") + 1] ?? "";
    expect(filter).toContain("adelay=2000|2000");
    expect(filter).toContain("amix=inputs=2");
    expect(await readdir(workDir)).toEqual([]);
  });

  it("refuses with E_AUDIO_UNAVAILABLE and starts no ffmpeg call when a cue audio object is missing", async () => {
    const { store } = memoryStore({ [SOURCE_KEY]: new TextEncoder().encode("video") });
    const calls: Array<{ file: string; args: readonly string[] }> = [];
    const r = await mixApprovedCues(
      { getProject: async () => PROJECT, store, workDir, runner: fakeFfmpeg(calls) },
      PLAN,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUDIO_UNAVAILABLE" } });
    expect(calls).toHaveLength(0);
    expect(await readdir(workDir)).toEqual([]);
  });

  it("returns E_FFMPEG with the stage name when ffmpeg fails twice, and stores nothing", async () => {
    const { store, objects } = memoryStore({
      [SOURCE_KEY]: new TextEncoder().encode("video"),
      [AUDIO_KEY]: new TextEncoder().encode("cue audio"),
    });
    let attempts = 0;
    const failing: ProcessRunner = async () => {
      attempts++;
      throw new Error("exit 1");
    };
    const r = await mixApprovedCues(
      { getProject: async () => PROJECT, store, workDir, runner: failing },
      PLAN,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_FFMPEG" } });
    expect(r.ok ? "" : r.error.message).toContain("mix failed");
    expect(attempts).toBe(2);
    expect(objects.has(mixKey(PROJECT_ID))).toBe(false);
  });

  it("reports a storage read failure as E_AUDIO_UNAVAILABLE, not E_FFMPEG", async () => {
    const { store } = memoryStore({ [SOURCE_KEY]: new TextEncoder().encode("video") });
    store.download = async () => {
      throw new Error("bucket down");
    };
    const r = await mixApprovedCues(
      { getProject: async () => PROJECT, store, workDir, runner: fakeFfmpeg([]) },
      PLAN,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUDIO_UNAVAILABLE" } });
  });

  it("reports a storage write failure as E_AUDIO_UNAVAILABLE, not E_FFMPEG", async () => {
    const { store } = memoryStore({
      [SOURCE_KEY]: new TextEncoder().encode("video"),
      [AUDIO_KEY]: new TextEncoder().encode("cue audio"),
    });
    store.upload = async () => {
      throw new Error("bucket down");
    };
    const r = await mixApprovedCues(
      { getProject: async () => PROJECT, store, workDir, runner: fakeFfmpeg([]) },
      PLAN,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUDIO_UNAVAILABLE" } });
  });

  it("returns E_NOT_FOUND when the project does not exist", async () => {
    const { store } = memoryStore();
    const r = await mixApprovedCues(
      { getProject: async () => null, store, workDir, runner: fakeFfmpeg([]) },
      PLAN,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
  });
});

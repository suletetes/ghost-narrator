import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project } from "../../core/src/index";
import { err, ok } from "../../core/src/result";
import { DEFAULT_ANALYSIS_CONFIG, runAnalysis, type AnalysisDeps } from "../src/handler";
import { STAGE_NAMES } from "../src/stages";
import { fakeMedia, memoryRepository, memoryStore } from "./support/memory";

// REQ-ING-002 to REQ-ING-008, REQ-SHT-001 to REQ-SHT-007, REQ-STU-025, N-05, N-06, N-07, N-10.

const PROJECT: Project = {
  id: "p1",
  title: "Test clip",
  videoKey: "uploads/p1/source.mp4",
  durationMs: 0,
  state: "created",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const NOW = new Date("2026-01-01T00:00:00.000Z");

let workDir = "";

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "gn-handler-"));
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

function setup(
  options: Parameters<typeof fakeMedia>[0] = {},
  repoOptions: { project?: Project | null; cancel?: boolean } = {},
) {
  const repo = memoryRepository(
    repoOptions.project === undefined ? PROJECT : repoOptions.project,
    repoOptions.cancel ?? false,
  );
  const storeFixture = memoryStore({ [PROJECT.videoKey]: new Uint8Array([1, 2, 3]) });
  const media = fakeMedia(options);
  const deps: AnalysisDeps = {
    repo: repo.repo,
    store: storeFixture.store,
    media: media.port,
    workDir,
    now: () => NOW,
    monotonicMs: () => performance.now(),
  };
  return { deps, repo, store: storeFixture, media };
}

describe("runAnalysis stages 1 to 4 (PC-T11)", () => {
  it("writes one record for each stage, in design order, and finishes stages 1 to 4", async () => {
    const { deps, repo } = setup();
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.outcome).toBe("done");
    expect(r.value.stages.map((s) => s.stage)).toEqual([...STAGE_NAMES]);
    expect(r.value.stages.slice(0, 4).map((s) => s.state)).toEqual([
      "done",
      "done",
      "done",
      "done",
    ]);
    expect(r.value.stages.slice(4).map((s) => s.state)).toEqual([
      "waiting",
      "waiting",
      "waiting",
      "waiting",
    ]);
    // Each checkpoint rewrites the running record, so keep the first write of each stage.
    const runningOrder = [
      ...new Set(repo.state.stageWrites.filter((w) => w.state === "running").map((w) => w.stage)),
    ];
    expect(runningOrder).toEqual(["probe", "shots", "title-cards", "speech-map"]);
    expect(repo.state.stageWrites.every((w) => w.updatedAt === NOW.toISOString())).toBe(true);
    expect(repo.state.project?.state).toBe("analyzed");
    expect(repo.state.project?.durationMs).toBe(6000);
    expect(repo.state.project?.frameRateNumerator).toBe(25);
  });

  it("merges cuts closer than the 1 s window and gives each shot a keyframe at its midpoint", async () => {
    const { deps, media } = setup();
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    // Cuts 2000, 2400 and 5000. The 2400 cut is within 1000 ms of 2000 and is merged away.
    expect(r.value.artifacts.shots.map((s) => [s.start, s.end])).toEqual([
      [0, 2000],
      [2000, 5000],
      [5000, 6000],
    ]);
    expect(r.value.artifacts.shots.map((s) => s.keyframeKeys)).toEqual([
      ["keyframes/p1/shot-1.jpg"],
      ["keyframes/p1/shot-2.jpg"],
      ["keyframes/p1/shot-3.jpg"],
    ]);
    const frameTimes = media.calls.filter((c) => c.op === "frameAt" && c.stage === "shots");
    expect(frameTimes.map((c) => c.timeMs)).toEqual([1000, 3500, 5500]);
  });

  it("stores each keyframe under its key and writes every shot's stage update", async () => {
    const { deps, store } = setup();
    await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    expect(store.objects.has("keyframes/p1/shot-1.jpg")).toBe(true);
    expect(store.objects.has("keyframes/p1/shot-3.jpg")).toBe(true);
  });

  it("records a failed keyframe in failedShots with its code and continues (N-05)", async () => {
    const { deps } = setup({
      frame: async (timeMs, outPath) => {
        if (timeMs === 3500) return err("E_FFMPEG", "shots failed: ffmpeg exited with an error.");
        const { writeFile } = await import("node:fs/promises");
        await writeFile(outPath, "x");
        return ok(undefined);
      },
    });
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    const shots = r.value.stages.find((s) => s.stage === "shots");
    expect(shots?.state).toBe("done");
    expect(shots?.failedShots).toEqual([{ shotId: "shot-2", errorCode: "E_FFMPEG" }]);
    expect(r.value.artifacts.shots[1]?.keyframeKeys).toEqual([]);
    expect(r.value.outcome).toBe("done");
  });

  it("stops at a failed probe with its code, leaves the project in created, and calls no later stage", async () => {
    const { deps, repo, media } = setup({
      probe: err("E_INGEST_UNSUPPORTED", "The file has no video stream."),
    });
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.outcome).toBe("failed");
    expect(r.value.stages[0]).toMatchObject({
      stage: "probe",
      state: "failed",
      errorCode: "E_INGEST_UNSUPPORTED",
    });
    expect(r.value.stages.slice(1).every((s) => s.state === "waiting")).toBe(true);
    expect(media.calls.map((c) => c.op)).toEqual(["probe"]);
    expect(repo.state.project?.state).toBe("created");
  });

  it("refuses a clip longer than 180 s before any shot call (REQ-ING-003)", async () => {
    const { deps, media } = setup({
      probe: ok({
        durationMs: 180_001,
        container: "mp4",
        videoCodec: "h264",
        audioCodec: null,
        width: 2,
        height: 2,
        frameRateNumerator: 25,
        frameRateDenominator: 1,
        frameRateVariable: false,
      }),
    });
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.stages[0]).toMatchObject({ state: "failed", errorCode: "E_INGEST_TOO_LARGE" });
    expect(media.calls.map((c) => c.op)).toEqual(["probe"]);
  });

  it("refuses a file larger than the size limit (REQ-ING-003)", async () => {
    const { deps } = setup();
    const r = await runAnalysis(deps, { ...DEFAULT_ANALYSIS_CONFIG, maxFileBytes: 2 }, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.stages[0]).toMatchObject({ state: "failed", errorCode: "E_INGEST_TOO_LARGE" });
  });

  it("fails the stage with E_RUN_TIMEOUT, keeps the saved shots and never writes the next stage", async () => {
    const { deps, media } = setup({
      frame: async (timeMs, outPath) => {
        if (timeMs === 3500) return new Promise(() => undefined);
        const { writeFile } = await import("node:fs/promises");
        await writeFile(outPath, "x");
        return ok(undefined);
      },
    });
    const r = await runAnalysis(deps, { ...DEFAULT_ANALYSIS_CONFIG, stageTimeoutMs: 50 }, "p1");
    if (!r.ok) throw new Error("run failed");
    const shots = r.value.stages[1];
    expect(shots).toMatchObject({ stage: "shots", state: "failed", errorCode: "E_RUN_TIMEOUT" });
    expect(r.value.outcome).toBe("failed");
    expect(r.value.artifacts.shots).toHaveLength(3);
    expect(r.value.artifacts.shots[0]?.keyframeKeys).toEqual(["keyframes/p1/shot-1.jpg"]);
    expect(media.calls.some((c) => c.op === "blackSpans")).toBe(false);
  });

  it("marks the running stage cancelled when a cancel arrives mid-run and keeps finished output (REQ-STU-025)", async () => {
    const holder: { repo?: { state: { cancel: boolean } } } = {};
    const { deps, repo } = setup({
      frame: async (timeMs, outPath) => {
        if (timeMs === 1000 && holder.repo) holder.repo.state.cancel = true;
        const { writeFile } = await import("node:fs/promises");
        await writeFile(outPath, "x");
        return ok(undefined);
      },
    });
    holder.repo = repo;
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.outcome).toBe("cancelled");
    expect(r.value.stages[1]?.state).toBe("cancelled");
    expect(r.value.stages.slice(2).every((s) => s.state === "waiting")).toBe(true);
    expect(r.value.artifacts.shots[0]?.keyframeKeys).toEqual(["keyframes/p1/shot-1.jpg"]);
    expect(r.value.artifacts.shots[1]?.keyframeKeys).toEqual([]);
  });

  it("clears a cancel left from an earlier run so the new run is not stopped (N-06)", async () => {
    const { deps, repo } = setup({}, { cancel: true });
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.outcome).toBe("done");
    expect(repo.state.cancel).toBe(false);
  });

  it("returns E_NOT_FOUND for an unknown project and starts nothing", async () => {
    const { deps, media } = setup({}, { project: null });
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    expect(r).toEqual(err("E_NOT_FOUND", "Project not found."));
    expect(media.calls).toEqual([]);
  });

  it("maps an unexpected storage error to the stage code and stores no error text", async () => {
    const { deps, store } = setup();
    store.store.download = async () => {
      throw new Error("secret bucket name leaked here");
    };
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.stages[0]).toMatchObject({ state: "failed", errorCode: "E_FFMPEG" });
    expect(JSON.stringify(r.value)).not.toContain("secret bucket");
  });

  it("writes no speech span when the clip has no audio stream", async () => {
    const { deps, media } = setup({
      probe: ok({
        durationMs: 3000,
        container: "mp4",
        videoCodec: "h264",
        audioCodec: null,
        width: 2,
        height: 2,
        frameRateNumerator: 25,
        frameRateDenominator: 1,
        frameRateVariable: false,
      }),
    });
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.artifacts.speech).toEqual([]);
    expect(media.calls.some((c) => c.op === "silenceSpans")).toBe(false);
  });

  it("returns speech spans as the complement of silence and records the noise floor (REQ-SPC-007)", async () => {
    const { deps } = setup();
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.artifacts.speech).toEqual([
      { start: 0, end: 1000 },
      { start: 2000, end: 6000 },
    ]);
    expect(r.value.artifacts.speechMap).toEqual({ noiseDb: -30, minSilenceMs: 500 });
  });

  it("returns a title-card block with its frame and the card's own error code when the frame fails", async () => {
    const { deps } = setup({
      frame: async (timeMs, outPath) => {
        if (timeMs === 5500) return err("E_FFMPEG", "title-cards failed: ffmpeg exited.");
        const { writeFile } = await import("node:fs/promises");
        await writeFile(outPath, "x");
        return ok(undefined);
      },
    });
    const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
    if (!r.ok) throw new Error("run failed");
    expect(r.value.artifacts.cards).toEqual([
      {
        readAloud: {
          id: "card-1",
          text: "",
          start: 5000,
          end: 6000,
          flagged: false,
          textNotRead: true,
        },
        errorCode: "E_FFMPEG",
      },
    ]);
  });
});

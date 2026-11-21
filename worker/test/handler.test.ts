import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project } from "../../core/src/index";
import { err, ok, type ErrorCode, type Result } from "../../core/src/result";
import { emptyArtifacts, type Artifacts } from "../src/artifacts";
import { imageHash, objectDescriptionCache } from "../src/cache";
import { FakeDrafter, type FakeDrafterOptions } from "../src/drafter/fake";
import {
  DEFAULT_ANALYSIS_CONFIG,
  PROMPT_VERSION,
  runAnalysis,
  type AnalysisDeps,
  type RetryRequest,
} from "../src/handler";
import { FakeMeasurer } from "../src/measure/fake";
import { audioKey, type MeasureInput, type MeasureOutput } from "../src/measure/types";
import { STAGE_NAMES, type StageRecord } from "../src/stages";
import { fakeMedia, memoryRepository, memoryStore } from "./support/memory";

// REQ-ING-002 to REQ-ING-008, REQ-SHT-001 to REQ-SHT-007, REQ-DRF-001 to REQ-DRF-018,
// REQ-CRT-001 to REQ-CRT-007, REQ-TIT-001 to REQ-TIT-012, REQ-SCH-001, REQ-SPC-007,
// REQ-STU-025, N-03 to N-08, A-06, A-07, A-08.

const PROJECT: Project = {
  id: "p1",
  title: "Test clip",
  videoKey: "uploads/p1/source.mp4",
  durationMs: 0,
  state: "created",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const NOW = new Date("2026-01-01T00:00:00.000Z");
const VOICES = ["Joanna", "Matthew"];
/** Four cuts make five shots of one second, then one more second at the end. */
const FIVE_SHOT_CUTS = [1000, 2000, 3000, 4000];
/** One cut makes two shots: [0, 2000) and [2000, 6000). No cut makes one shot. */
const NO_CUTS: number[] = [];
const TWENTY_ONE_WORDS = Array.from({ length: 21 }, (_, i) => `w${i}`).join(" ");

let workDir = "";

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "gn-handler-"));
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

interface SetupOptions {
  media?: Parameters<typeof fakeMedia>[0];
  drafter?: FakeDrafterOptions;
  measureAndRender?: (input: MeasureInput) => Promise<Result<MeasureOutput>>;
  project?: Project | null;
  cancel?: boolean;
  cast?: string[];
}

function setup(options: SetupOptions = {}) {
  const base = options.project === undefined ? PROJECT : options.project;
  const project =
    base === null ? null : { ...base, ...(options.cast ? { cast: options.cast } : {}) };
  const repo = memoryRepository(project, options.cancel ?? false);
  const store = memoryStore({ [PROJECT.videoKey]: new Uint8Array([1, 2, 3]) });
  const media = fakeMedia(options.media);
  const drafter = new FakeDrafter(options.drafter);
  const fake = new FakeMeasurer(store.store, VOICES);
  let counter = 0;
  const deps: AnalysisDeps = {
    repo: repo.repo,
    store: store.store,
    media: media.port,
    drafter,
    measurer: options.measureAndRender ? { measureAndRender: options.measureAndRender } : fake,
    cache: objectDescriptionCache(store.store),
    modelId: "model-a",
    voiceIds: VOICES,
    newId: () => `id-${++counter}`,
    workDir,
    now: () => NOW,
    monotonicMs: () => performance.now(),
  };
  return { deps, repo, store, media, drafter };
}

type Setup = ReturnType<typeof setup>;

async function run(s: Setup, retry?: RetryRequest, config = DEFAULT_ANALYSIS_CONFIG) {
  const r = await runAnalysis(s.deps, config, "p1", retry);
  if (!r.ok) throw new Error(`run failed: ${r.error.code}`);
  return r.value;
}

function stage(stages: StageRecord[], name: string): StageRecord {
  const found = stages.find((s) => s.stage === name);
  if (!found) throw new Error(`no record for ${name}`);
  return found;
}

/** The shot cues of a run. Title-card cues (REQ-TIT-005) have their own tests below. */
function shotCues(artifacts: Artifacts): Artifacts["cues"] {
  return artifacts.cues.filter((c) => c.source !== "title-card");
}

/** Audio keys that a stored measuredHash should have but do not (T-021 acceptance). */
function missingAudio(artifacts: Artifacts, objects: Map<string, Uint8Array>): string[] {
  return artifacts.cues
    .filter((c) => c.measuredHash !== undefined)
    .map((c) => audioKey("p1", c.id, c.measuredHash as string))
    .filter((key) => !objects.has(key));
}

describe("full run, stages 1 to 8 (PC-T11, T-021)", () => {
  it("runs every stage in design order, ends in drafted, and writes a record per stage", async () => {
    const s = setup();
    const r = await run(s);
    expect(r.outcome).toBe("done");
    expect(r.stages.map((x) => x.stage)).toEqual([...STAGE_NAMES]);
    expect(r.stages.every((x) => x.state === "done")).toBe(true);
    expect(s.repo.state.project?.state).toBe("drafted");
    const running = [
      ...new Set(s.repo.state.stageWrites.filter((w) => w.state === "running").map((w) => w.stage)),
    ];
    expect(running).toEqual([...STAGE_NAMES]);
    expect(s.repo.state.stageWrites.every((w) => w.updatedAt === NOW.toISOString())).toBe(true);
  });

  it("measures every cue, sets its duration and hash, and stores its audio object (REQ-SCH-001)", async () => {
    const s = setup();
    const r = await run(s);
    expect(shotCues(r.artifacts)).toHaveLength(3);
    for (const cue of shotCues(r.artifacts)) {
      expect(cue.duration).toBeGreaterThanOrEqual(1000);
      expect(cue.measuredHash).toMatch(/^[0-9a-f]{64}$/);
      expect(cue.status).toBe("draft");
    }
    expect(missingAudio(r.artifacts, s.store.objects)).toEqual([]);
  });

  it("fails the audio check when a stored measuredHash has no object (T-021 acceptance)", async () => {
    const s = setup();
    const r = await run(s);
    const [first] = shotCues(r.artifacts);
    if (!first?.measuredHash) throw new Error("no measured cue");
    const key = audioKey("p1", first.id, first.measuredHash);
    s.store.objects.delete(key);
    expect(missingAudio(r.artifacts, s.store.objects)).toEqual([key]);
  });

  it("returns the drafter text with the shot id, the anchor at the shot start, and status draft", async () => {
    const s = setup();
    const r = await run(s);
    expect(shotCues(r.artifacts)[0]).toMatchObject({
      shotId: "shot-1",
      status: "draft",
      source: "shot",
      anchor: 0,
    });
    expect(shotCues(r.artifacts)[0]?.text).toBe("A fake description for keyframes/p1/shot-1.jpg.");
  });

  it("refuses a full run when every stage is already done (N-06)", async () => {
    const s = setup();
    await run(s);
    expect(await runAnalysis(s.deps, DEFAULT_ANALYSIS_CONFIG, "p1")).toEqual(
      err(
        "E_STATE_ILLEGAL_TRANSITION",
        "Every stage is done. Retry a failed card or shot, or resume.",
      ),
    );
  });

  it("returns E_NOT_FOUND for an unknown project and starts nothing", async () => {
    const s = setup({ project: null });
    expect(await runAnalysis(s.deps, DEFAULT_ANALYSIS_CONFIG, "p1")).toEqual(
      err("E_NOT_FOUND", "Project not found."),
    );
    expect(s.media.calls).toEqual([]);
  });
});

describe("probe, shots and keyframes (REQ-SHT-002, REQ-SHT-004, REQ-ING-002)", () => {
  it("records the probe on the project and merges cuts closer than 1 s (REQ-SHT-002)", async () => {
    const s = setup();
    const r = await run(s);
    expect(s.repo.state.project).toMatchObject({
      durationMs: 6000,
      frameRateNumerator: 25,
      frameRateDenominator: 1,
      frameRateVariable: false,
    });
    // Cuts 2000, 2400 and 5000. The 2400 cut is within 1000 ms of 2000 and is merged away.
    expect(r.artifacts.shots.map((x) => [x.start, x.end])).toEqual([
      [0, 2000],
      [2000, 5000],
      [5000, 6000],
    ]);
    expect(
      s.media.calls.filter((c) => c.op === "frameAt" && c.stage === "shots").map((c) => c.timeMs),
    ).toEqual([1000, 3500, 5500]);
  });

  it("records a failed keyframe in failedShots and continues the run (N-05)", async () => {
    const s = setup({
      media: {
        frame: async (timeMs, outPath) => {
          if (timeMs === 3500) return err("E_FFMPEG", "shots failed");
          await writeFile(outPath, "x");
          return ok(undefined);
        },
      },
    });
    const r = await run(s);
    expect(stage(r.stages, "shots")).toMatchObject({
      state: "done",
      failedShots: [{ shotId: "shot-2", errorCode: "E_FFMPEG" }],
    });
    expect(r.artifacts.shots[1]?.keyframeKeys).toEqual([]);
    expect(r.outcome).toBe("done");
  });

  it("stops at a failed probe with its code, keeps the project in created, and calls no later media step", async () => {
    const s = setup({
      media: { probe: err("E_INGEST_UNSUPPORTED", "The file has no video stream.") },
    });
    const r = await run(s);
    expect(r.outcome).toBe("failed");
    expect(stage(r.stages, "probe")).toMatchObject({
      state: "failed",
      errorCode: "E_INGEST_UNSUPPORTED",
    });
    expect(r.stages.slice(1).every((x) => x.state === "waiting")).toBe(true);
    expect(s.media.calls.map((c) => c.op)).toEqual(["probe"]);
    expect(s.repo.state.project?.state).toBe("created");
  });

  it("refuses a clip longer than 180 s before any drafting call (REQ-ING-003)", async () => {
    const s = setup({
      media: {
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
      },
    });
    const r = await run(s);
    expect(stage(r.stages, "probe")).toMatchObject({
      state: "failed",
      errorCode: "E_INGEST_TOO_LARGE",
    });
    expect(s.drafter.draftCalls).toHaveLength(0);
    expect(s.media.calls.map((c) => c.op)).toEqual(["probe"]);
  });

  it("refuses a file larger than the size limit (REQ-ING-003)", async () => {
    const s = setup();
    const r = await run(s, undefined, { ...DEFAULT_ANALYSIS_CONFIG, maxFileBytes: 2 });
    expect(stage(r.stages, "probe")).toMatchObject({
      state: "failed",
      errorCode: "E_INGEST_TOO_LARGE",
    });
  });

  it("refuses an oversized stored source before downloading it", async () => {
    const s = setup();
    let downloads = 0;
    const download = s.store.store.download.bind(s.store.store);
    s.store.store.download = async (key, localPath) => {
      downloads += 1;
      return download(key, localPath);
    };
    const r = await run(s, undefined, { ...DEFAULT_ANALYSIS_CONFIG, maxFileBytes: 2 });
    expect(stage(r.stages, "probe")).toMatchObject({
      state: "failed",
      errorCode: "E_INGEST_TOO_LARGE",
    });
    expect(downloads).toBe(0);
    expect(s.media.calls).toHaveLength(0);
  });

  it("maps an unexpected storage error to the stage code and stores no error text", async () => {
    const s = setup();
    s.store.store.download = async () => {
      throw new Error("secret bucket name leaked here");
    };
    const r = await run(s);
    expect(stage(r.stages, "probe")).toMatchObject({ state: "failed", errorCode: "E_FFMPEG" });
    expect(JSON.stringify(r)).not.toContain("secret bucket");
  });
});

describe("title cards and speech map (REQ-TIT-001, REQ-TIT-012, REQ-SPC-001, REQ-SPC-007)", () => {
  it("reads each card and flags a block whose reading time exceeds its on-screen time (REQ-TIT-008)", async () => {
    const s = setup({ drafter: { readCard: () => ok({ text: "THE END" }) } });
    const r = await run(s);
    expect(r.artifacts.cards).toEqual([
      {
        readAloud: {
          id: "card-5000-6000",
          text: "THE END",
          start: 5000,
          end: 6000,
          flagged: false,
          textNotRead: false,
        },
        frameKey: "frames/p1/card-5000-6000.jpg",
      },
    ]);
  });

  it("keeps a card whose frame failed with the frame error code, and the run goes on", async () => {
    const s = setup({
      media: {
        frame: async (timeMs, outPath) => {
          if (timeMs === 5500) return err("E_FFMPEG", "title-cards failed");
          await writeFile(outPath, "x");
          return ok(undefined);
        },
      },
    });
    const r = await run(s);
    expect(r.artifacts.cards).toEqual([
      {
        readAloud: {
          id: "card-5000-6000",
          text: "",
          start: 5000,
          end: 6000,
          flagged: false,
          textNotRead: true,
        },
        errorCode: "E_FFMPEG",
      },
    ]);
    expect(r.outcome).toBe("done");
  });

  it("returns speech spans as the complement of silence and records the noise floor", async () => {
    const s = setup();
    const r = await run(s);
    expect(r.artifacts.speech).toEqual([
      { start: 0, end: 1000 },
      { start: 2000, end: 5000 },
    ]);
    expect(r.artifacts.speechMap).toEqual({ noiseDb: -30, minSilenceMs: 500 });
  });

  it("writes no speech span when the clip has no audio stream", async () => {
    const s = setup({
      media: {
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
      },
    });
    const r = await run(s);
    expect(r.artifacts.speech).toEqual([]);
    expect(s.media.calls.some((c) => c.op === "silenceSpans")).toBe(false);
  });
});

describe("drafting stop rule (N-03, A-06, REQ-DRF-018)", () => {
  it("stops after three consecutive E_VISION_UNAVAILABLE results, keeps the draft, and lists the undrafted shots", async () => {
    const s = setup({
      media: { cuts: ok(FIVE_SHOT_CUTS) },
      drafter: {
        draft: (_input, call) =>
          call === 1
            ? ok({ text: "First draft.", confidence: 0.9 })
            : err("E_VISION_UNAVAILABLE", "down"),
      },
    });
    const r = await run(s);
    expect(r.outcome).toBe("failed");
    expect(stage(r.stages, "drafts")).toMatchObject({
      state: "failed",
      errorCode: "E_VISION_UNAVAILABLE",
    });
    expect(stage(r.stages, "drafts").failedShots).toEqual([
      { shotId: "shot-2", errorCode: "E_VISION_UNAVAILABLE" },
      { shotId: "shot-3", errorCode: "E_VISION_UNAVAILABLE" },
      { shotId: "shot-4", errorCode: "E_VISION_UNAVAILABLE" },
      { shotId: "shot-5", errorCode: "E_VISION_UNAVAILABLE" },
    ]);
    expect(s.drafter.draftCalls).toHaveLength(4);
    expect(shotCues(r.artifacts).map((c) => c.text)).toEqual(["First draft."]);
    expect(stage(r.stages, "critic").state).toBe("waiting");
    expect(stage(r.stages, "measure").state).toBe("waiting");
  });

  it("does not count E_VISION_INVALID, so the stop comes from the third unavailable result", async () => {
    const plan: ErrorCode[] = [
      "E_VISION_UNAVAILABLE",
      "E_VISION_INVALID",
      "E_VISION_UNAVAILABLE",
      "E_VISION_UNAVAILABLE",
    ];
    const s = setup({
      media: { cuts: ok(FIVE_SHOT_CUTS) },
      drafter: { draft: (_i, call) => err(plan[call - 1] ?? "E_VISION_INVALID", "x") },
    });
    const r = await run(s);
    expect(stage(r.stages, "drafts").errorCode).toBe("E_VISION_UNAVAILABLE");
    expect(s.drafter.draftCalls).toHaveLength(4);
  });

  it("does not stop early for E_VISION_INVALID, but fails when every shot failed", async () => {
    const s = setup({
      media: { cuts: ok(FIVE_SHOT_CUTS) },
      drafter: { draft: () => err("E_VISION_INVALID", "bad output") },
    });
    const r = await run(s);
    const drafts = stage(r.stages, "drafts");
    // The three-consecutive-unavailable rule ignores invalid output, so all five calls run. The
    // all-failed guard then fails the stage instead of advancing the project with zero drafts.
    expect(drafts.state).toBe("failed");
    expect(drafts.errorCode).toBe("E_VISION_INVALID");
    expect(drafts.failedShots.map((f) => f.errorCode)).toEqual(Array(5).fill("E_VISION_INVALID"));
    expect(s.drafter.draftCalls).toHaveLength(5);
  });

  it("resets the count on a success, so two failures in a row never stop the stage", async () => {
    const plan: Array<ErrorCode | "ok"> = [
      "E_VISION_UNAVAILABLE",
      "E_VISION_UNAVAILABLE",
      "ok",
      "E_VISION_UNAVAILABLE",
      "E_VISION_UNAVAILABLE",
    ];
    const s = setup({
      media: { cuts: ok(FIVE_SHOT_CUTS) },
      drafter: {
        draft: (_i, call) => {
          const step = plan[call - 1] ?? "ok";
          return step === "ok" ? ok({ text: "Fine.", confidence: 1 }) : err(step, "x");
        },
      },
    });
    const r = await run(s);
    expect(stage(r.stages, "drafts").state).toBe("done");
    expect(s.drafter.draftCalls).toHaveLength(5);
    expect(shotCues(r.artifacts)).toHaveLength(1);
  });

  it("does not reuse a cached description when the prompt context differs (REQ-DRF-002, REQ-DRF-011)", async () => {
    // Keyframes sit at 500, 1500, 2500, 3500 and 5000 ms. Shot 1 and shot 3 share bytes, but shot 3
    // has a different previous-cue context, so it is drafted again rather than answered from cache.
    const sharedBytes = new Set([500, 2500]);
    const s = setup({
      media: {
        cuts: ok(FIVE_SHOT_CUTS),
        frame: async (timeMs, outPath) => {
          await writeFile(outPath, sharedBytes.has(timeMs) ? "same-frame" : `frame@${timeMs}`);
          return ok(undefined);
        },
      },
      drafter: {
        draft: (_i, call) =>
          call === 1
            ? ok({ text: "Shot one.", confidence: 0.9 })
            : err("E_VISION_UNAVAILABLE", "x"),
      },
    });
    const r = await run(s);
    const drafts = stage(r.stages, "drafts");
    expect(drafts.state).toBe("failed");
    expect(drafts.errorCode).toBe("E_VISION_UNAVAILABLE");
    expect(drafts.failedShots).toEqual([
      { shotId: "shot-2", errorCode: "E_VISION_UNAVAILABLE" },
      { shotId: "shot-3", errorCode: "E_VISION_UNAVAILABLE" },
      { shotId: "shot-4", errorCode: "E_VISION_UNAVAILABLE" },
      { shotId: "shot-5", errorCode: "E_VISION_UNAVAILABLE" },
    ]);
    // Shots 2 to 4 fail consecutively, so the stop rule fails shot 5 without drafting it.
    expect(s.drafter.draftCalls).toHaveLength(4);
    expect(shotCues(r.artifacts).map((c) => c.shotId)).toEqual(["shot-1"]);
  });

  it("passes the previous cues, the cast list and the read-aloud blocks to each draft call (REQ-DRF-002, REQ-DRF-015)", async () => {
    const s = setup({ cast: ["Ada"], media: { cuts: ok([2000]) } });
    await run(s);
    const [first, second] = s.drafter.draftCalls;
    expect(first?.cast).toEqual(["Ada"]);
    expect(first?.keyframes).toEqual(["keyframes/p1/shot-1.jpg"]);
    expect(first?.readAloud.map((b) => b.id)).toEqual(["card-5000-6000"]);
    expect(second?.previousCues.map((c) => c.id)).toEqual(["id-1"]);
  });
});

describe("shot draft cache (REQ-DRF-004, REQ-DRF-011)", () => {
  /** Every frame, keyframe or card, has the same bytes, so every image hash is equal. */
  const identicalFrames = async (_timeMs: number, outPath: string): Promise<Result<void>> => {
    await writeFile(outPath, "same-frame");
    return ok(undefined);
  };

  it("does not reuse a cached description when earlier cues change the prompt (REQ-DRF-002, REQ-DRF-011)", async () => {
    const s = setup({ media: { frame: identicalFrames } });
    const r = await run(s);
    expect(s.drafter.draftCalls).toHaveLength(3);
    expect(shotCues(r.artifacts).map((c) => c.shotId)).toEqual(["shot-1", "shot-2", "shot-3"]);
    expect(new Set(shotCues(r.artifacts).map((c) => c.text)).size).toBe(3);
    expect(shotCues(r.artifacts)[1]?.confidence).toBe(0.5);
  });

  it("does not return a title card's read text as a shot description (REQ-DRF-004)", async () => {
    const s = setup({
      media: { frame: identicalFrames },
      drafter: { readCard: () => ok({ text: "CARD TEXT" }) },
    });
    const r = await run(s);
    expect(r.artifacts.cards[0]?.readAloud.text).toBe("CARD TEXT");
    expect(shotCues(r.artifacts).map((c) => c.text)).not.toContain("CARD TEXT");
    expect(s.drafter.draftCalls).toHaveLength(3);
  });

  it("makes one draft title-card cue per read card, with the card id and text as written (REQ-TIT-005)", async () => {
    const s = setup({
      media: { frame: identicalFrames },
      drafter: { readCard: () => ok({ text: "CARD TEXT" }) },
    });
    const r = await run(s);
    const card = r.artifacts.cards[0]?.readAloud;
    const cardCues = r.artifacts.cues.filter((c) => c.source === "title-card");
    expect(cardCues).toHaveLength(1);
    expect(cardCues[0]).toMatchObject({ id: card?.id, text: "CARD TEXT", status: "draft" });
    expect(cardCues[0]?.criticFindings).toBeUndefined();
    expect(cardCues[0]?.measuredHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("makes no title-card cue for a card with no read text", async () => {
    const s = setup({
      media: { frame: identicalFrames },
      drafter: { readCard: () => ok({ text: "" }) },
    });
    const r = await run(s);
    expect(r.artifacts.cues.some((c) => c.source === "title-card")).toBe(false);
  });
});

describe("draft provenance (REQ-AUD-003)", () => {
  it("records the model id, prompt version and keyframe hash on each drafted cue, drafted or cached", async () => {
    const identicalFrames = async (_timeMs: number, outPath: string): Promise<Result<void>> => {
      await writeFile(outPath, "same-frame");
      return ok(undefined);
    };
    const s = setup({ media: { frame: identicalFrames } });
    const r = await run(s);
    const keyframe = s.store.objects.get("keyframes/p1/shot-1.jpg");
    if (!keyframe) throw new Error("no keyframe stored");
    const hash = imageHash(keyframe);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(shotCues(r.artifacts)).toHaveLength(3);
    for (const cue of shotCues(r.artifacts)) {
      expect(cue.provenance).toEqual({
        modelId: "model-a",
        promptVersion: PROMPT_VERSION,
        imageHashes: [hash],
      });
    }
  });

  it("records the model id and prompt version on a critic shortened draft (REQ-CRT-006)", async () => {
    const s = setup({
      media: { cuts: ok(NO_CUTS) },
      drafter: {
        draft: () => ok({ text: TWENTY_ONE_WORDS, confidence: 0.6 }),
        critique: () => ok({ findings: [], shortened: "A short cue." }),
      },
    });
    const r = await run(s);
    const shortened = shotCues(r.artifacts).find((c) => c.replacesCueId !== undefined);
    expect(shortened?.provenance).toEqual({
      modelId: "model-a",
      promptVersion: PROMPT_VERSION,
      imageHashes: [],
    });
  });
});

describe("critic (REQ-CRT-001 to REQ-CRT-007, A-07, A-08)", () => {
  it("makes one shortened draft that replaces a cue over 20 words, and keeps the original as a draft", async () => {
    const s = setup({
      media: { cuts: ok(NO_CUTS) },
      drafter: {
        draft: () => ok({ text: TWENTY_ONE_WORDS, confidence: 0.6 }),
        critique: () => ok({ findings: [], shortened: "A short cue." }),
      },
    });
    const r = await run(s);
    expect(shotCues(r.artifacts)).toHaveLength(2);
    const [original, shortened] = shotCues(r.artifacts);
    expect(original).toMatchObject({ status: "draft", text: TWENTY_ONE_WORDS });
    expect(original?.replacesCueId).toBeUndefined();
    expect(shortened).toMatchObject({
      status: "draft",
      text: "A short cue.",
      replacesCueId: original?.id,
      shotId: "shot-1",
    });
    expect(original?.criticFindings?.map((f) => `${f.check}:${f.result}`)).toEqual([
      "length:shorten",
      "duplication:ok",
    ]);
  });

  it("makes no shortened draft for a cue within the word limit", async () => {
    const s = setup({
      media: { cuts: ok(NO_CUTS) },
      drafter: { critique: () => ok({ findings: [], shortened: "Shorter." }) },
    });
    const r = await run(s);
    expect(shotCues(r.artifacts)).toHaveLength(1);
  });

  it("does not review again a cue the critic already reviewed before a stop (resume)", async () => {
    const holder: { repo?: { state: { cancel: boolean } } | undefined } = {};
    const s = setup({
      media: { cuts: ok(FIVE_SHOT_CUTS) },
      drafter: {
        critique: () => {
          if (holder.repo) holder.repo.state.cancel = true;
          return ok({ findings: [] });
        },
      },
    });
    holder.repo = s.repo;
    const first = await run(s);
    expect(first.outcome).toBe("cancelled");
    expect(s.drafter.critiqueCalls).toHaveLength(1);
    holder.repo = undefined;
    const resumed = await run(s, { resume: true });
    expect(resumed.outcome).toBe("done");
    expect(s.drafter.critiqueCalls).toHaveLength(5);
    expect(shotCues(resumed.artifacts).every((c) => c.criticFindings !== undefined)).toBe(true);
  });

  it("records a critic failure on the shot and fails the stage when every cue failed", async () => {
    const s = setup({
      media: { cuts: ok(NO_CUTS) },
      drafter: { critique: () => err("E_VISION_UNAVAILABLE", "down") },
    });
    const r = await run(s);
    expect(stage(r.stages, "critic")).toMatchObject({
      state: "failed",
      errorCode: "E_VISION_UNAVAILABLE",
      failedShots: [{ shotId: "shot-1", errorCode: "E_VISION_UNAVAILABLE" }],
    });
  });

  it("keeps the first-seen code when every failure ties on count (BUG-025)", async () => {
    const plan: ErrorCode[] = [
      "E_VISION_INVALID",
      "E_VISION_UNAVAILABLE",
      "E_VISION_UNAVAILABLE",
      "E_VISION_INVALID",
    ];
    const s = setup({
      media: { cuts: ok([1000, 2000, 3000]) },
      drafter: { draft: (_input, call) => err(plan[call - 1] ?? "E_VISION_INVALID", "x") },
    });
    const r = await run(s);
    // Both codes occur twice. The first one seen wins, not the first to reach the max count.
    expect(stage(r.stages, "drafts")).toMatchObject({
      state: "failed",
      errorCode: "E_VISION_INVALID",
    });
  });
});

describe("measure and schedule (REQ-SCH-001, N-04, REQ-SCH-015)", () => {
  it("leaves a cue with no duration when measurement fails and fails the stage (N-05)", async () => {
    const s = setup({
      media: { cuts: ok(NO_CUTS) },
      measureAndRender: async () => err("E_POLLY", "Amazon Polly did not return audio."),
    });
    const r = await run(s);
    expect(shotCues(r.artifacts)[0]?.duration).toBeUndefined();
    expect(shotCues(r.artifacts)[0]?.measuredHash).toBeUndefined();
    expect(stage(r.stages, "measure")).toMatchObject({
      state: "failed",
      errorCode: "E_POLLY",
      failedShots: [{ shotId: "shot-1", errorCode: "E_POLLY" }],
    });
  });

  it("sets the duration only from the measurer result", async () => {
    const measured: MeasureOutput = { durationMs: 4321, key: "k", measuredHash: "f".repeat(64) };
    const s = setup({
      media: { cuts: ok(NO_CUTS) },
      measureAndRender: async () => ok(measured),
    });
    const r = await run(s);
    expect(shotCues(r.artifacts)[0]).toMatchObject({
      duration: 4321,
      measuredHash: "f".repeat(64),
    });
  });

  it("runs the scheduler with no approved cue, so nothing is placed", async () => {
    const s = setup();
    const r = await run(s);
    expect(stage(r.stages, "schedule").state).toBe("done");
    expect(r.schedule).toEqual({ placed: [], unplaced: [], pauses: [], reasons: {} });
  });

  it("fails the measure stage when no Polly voice can be resolved, before measuring", async () => {
    let calls = 0;
    const withoutVoice = { ...PROJECT };
    delete withoutVoice.voiceId;
    const s = setup({
      project: withoutVoice,
      measureAndRender: async () => {
        calls += 1;
        return ok({ durationMs: 1000, key: "k", measuredHash: "f".repeat(64) });
      },
    });
    s.deps.voiceIds = [];
    const r = await run(s);
    expect(stage(r.stages, "measure")).toMatchObject({
      state: "failed",
      errorCode: "E_VALIDATION",
    });
    expect(calls).toBe(0);
  });
});

describe("retry modes (REQ-DRF-013, N-08, design 10.1)", () => {
  it("redoes one card's OCR and measures and schedules it, without drafting or critic work", async () => {
    const s = setup({ drafter: { readCard: () => err("E_VISION_UNAVAILABLE", "down") } });
    const first = await run(s);
    expect(first.artifacts.cards[0]?.errorCode).toBe("E_VISION_UNAVAILABLE");
    s.deps.drafter = new FakeDrafter({ readCard: () => ok({ text: "THE END" }) });
    const before = s.repo.state.stageWrites.length;
    const second = await run(s, { cardIds: ["card-5000-6000"] });
    expect(second.artifacts.cards[0]?.readAloud.text).toBe("THE END");
    expect(second.artifacts.cards[0]?.errorCode).toBeUndefined();
    const cardCue = second.artifacts.cues.find((c) => c.source === "title-card");
    expect(cardCue?.duration).toBeGreaterThan(0);
    const touched = [...new Set(s.repo.state.stageWrites.slice(before).map((w) => w.stage))];
    expect(touched).toEqual(["title-cards", "measure", "schedule"]);
    expect(s.drafter.draftCalls).toHaveLength(3);
  });

  it("gives a card whose text changed a fresh cue id, matched by its read-aloud block", async () => {
    const s = setup({ drafter: { readCard: () => ok({ text: "OLD TEXT" }) } });
    const first = await run(s);
    const old = first.artifacts.cues.find((c) => c.source === "title-card");
    if (!old) throw new Error("no original card cue");
    expect(old.id).toBe("card-5000-6000");
    s.deps.drafter = new FakeDrafter({ readCard: () => ok({ text: "NEW TEXT" }) });
    s.deps.cache = objectDescriptionCache(memoryStore().store);
    const second = await run(s, { cardIds: [old.id] });
    const next = second.artifacts.cues.find((c) => c.source === "title-card");
    expect(next?.text).toBe("NEW TEXT");
    expect(next?.id).not.toBe(old.id);
    expect(second.artifacts.cards[0]?.readAloud.id).toBe(next?.id);
    expect(next?.duration).toBeGreaterThan(0);
    // A matched cue id and block id is required by the scheduler's validation: a mismatch fails the
    // stage with E_VALIDATION, so a done stage proves the new cue is placed at its block.
    expect(stage(second.stages, "schedule").state).toBe("done");
    expect(second.schedule).not.toBeNull();
  });

  it("extracts the frame of a card whose frame failed, then reads it on retry (REQ-TIT-012)", async () => {
    let frameFails = true;
    const s = setup({
      media: {
        frame: async (timeMs, outPath) => {
          if (timeMs === 5500 && frameFails) return err("E_FFMPEG", "title-cards failed");
          await writeFile(outPath, "x");
          return ok(undefined);
        },
      },
      drafter: { readCard: () => ok({ text: "THE END" }) },
    });
    const first = await run(s);
    expect(first.artifacts.cards[0]?.errorCode).toBe("E_FFMPEG");
    frameFails = false;
    const second = await run(s, { cardIds: ["card-5000-6000"] });
    expect(second.artifacts.cards[0]).toMatchObject({
      frameKey: "frames/p1/card-5000-6000.jpg",
      readAloud: { text: "THE END", textNotRead: false },
    });
    expect(second.artifacts.cards[0]?.errorCode).toBeUndefined();
  });

  it("drops an approved, measured card cue when its text becomes unreadable (BUG-021)", async () => {
    const s = setup({ drafter: { readCard: () => ok({ text: "THE END" }) } });
    await run(s);
    const cardCue = s.repo.state.artifacts.cues.find((c) => c.source === "title-card");
    if (!cardCue) throw new Error("no card cue to set up");
    cardCue.status = "approved";
    // The retry now reads no text from the card. The approved cue must not survive and be scheduled
    // against the old text, even though it has a measurement. Use an empty cache so the retry really
    // reads the new (empty) text instead of the first run's cached answer.
    s.deps.drafter = new FakeDrafter({ readCard: () => ok({ text: "" }) });
    s.deps.cache = objectDescriptionCache(memoryStore().store);
    const second = await run(s, { cardIds: ["card-5000-6000"] });
    expect(second.artifacts.cues.some((c) => c.source === "title-card")).toBe(false);
  });

  it("returns E_NOT_FOUND for a card id that is not in the project", async () => {
    const s = setup();
    await run(s);
    expect(
      await runAnalysis(s.deps, DEFAULT_ANALYSIS_CONFIG, "p1", { cardIds: ["card-9"] }),
    ).toEqual(err("E_NOT_FOUND", "A card id does not exist in this project."));
  });

  it("refuses a card retry with more than 500 ids", async () => {
    const s = setup();
    await run(s);
    const many = Array.from({ length: 501 }, (_, i) => `c${i}`);
    expect(
      await runAnalysis(s.deps, DEFAULT_ANALYSIS_CONFIG, "p1", { cardIds: many }),
    ).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("redoes one shot's draft, critic and measure, and leaves the other cues alone (REQ-DRF-013)", async () => {
    const s = setup({
      media: { cuts: ok([2000]) },
      drafter: {
        draft: (input) =>
          input.keyframes[0] === "keyframes/p1/shot-1.jpg"
            ? err("E_VISION_INVALID", "bad")
            : ok({ text: "Fine.", confidence: 1 }),
      },
    });
    const first = await run(s);
    expect(shotCues(first.artifacts).map((c) => c.shotId)).toEqual(["shot-2"]);
    s.deps.drafter = new FakeDrafter({ draft: () => ok({ text: "Redone.", confidence: 1 }) });
    const second = await run(s, { shotIds: ["shot-1"] });
    expect(second.outcome).toBe("done");
    expect(shotCues(second.artifacts).map((c) => c.text)).toEqual(["Fine.", "Redone."]);
    expect(shotCues(second.artifacts)[1]?.measuredHash).toMatch(/^[0-9a-f]{64}$/);
    expect(missingAudio(second.artifacts, s.store.objects)).toEqual([]);
  });

  it("redoes a keyframe for a shot that has none, then drafts it", async () => {
    let firstAttempt = true;
    const s = setup({
      media: {
        cuts: ok(NO_CUTS),
        frame: async (timeMs, outPath) => {
          if (timeMs === 3000 && firstAttempt) return err("E_FFMPEG", "shots failed");
          await writeFile(outPath, "x");
          return ok(undefined);
        },
      },
    });
    const first = await run(s);
    expect(first.artifacts.shots[0]?.keyframeKeys).toEqual([]);
    expect(stage(first.stages, "shots").failedShots).toEqual([
      { shotId: "shot-1", errorCode: "E_FFMPEG" },
    ]);
    firstAttempt = false;
    const second = await run(s, { shotIds: ["shot-1"] });
    expect(stage(second.stages, "shots").state).toBe("done");
    expect(second.artifacts.shots[0]?.keyframeKeys).toEqual(["keyframes/p1/shot-1.jpg"]);
    expect(shotCues(second.artifacts).map((c) => c.shotId)).toEqual(["shot-1"]);
  });

  it("resumes from the first stage that is not done", async () => {
    const s = setup({ media: { probe: err("E_FFMPEG", "probe failed") } });
    const first = await run(s);
    expect(first.outcome).toBe("failed");
    s.deps.media = fakeMedia().port;
    const resumed = await run(s, { resume: true });
    expect(resumed.outcome).toBe("done");
    expect(resumed.stages.every((x) => x.state === "done")).toBe(true);
    expect(s.repo.state.project?.state).toBe("drafted");
  });

  it("starts a resume from the first stage when the stored artifacts are gone", async () => {
    const s = setup({ media: { silence: err("E_FFMPEG", "silence failed") } });
    const first = await run(s);
    expect(first.outcome).toBe("failed");
    expect(stage(first.stages, "probe").state).toBe("done");
    // The artifact file expired: the stage records say probe and shots are done, the file is empty.
    s.repo.state.artifacts = emptyArtifacts();
    const media = fakeMedia();
    s.deps.media = media.port;
    const resumed = await run(s, { resume: true });
    expect(resumed.outcome).toBe("done");
    expect(media.calls.map((c) => c.op)).toContain("probe");
    expect(resumed.artifacts.probe).not.toBeNull();
    expect(resumed.artifacts.shots.length).toBeGreaterThan(0);
  });

  it("refuses a retry that names two modes, and a shot id that does not exist", async () => {
    const s = setup();
    await run(s);
    expect(
      await runAnalysis(s.deps, DEFAULT_ANALYSIS_CONFIG, "p1", {
        cardIds: ["card-5000-6000"],
        shotIds: ["shot-1"],
      }),
    ).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(await runAnalysis(s.deps, DEFAULT_ANALYSIS_CONFIG, "p1", { shotIds: ["nope"] })).toEqual(
      err("E_NOT_FOUND", "A shot id does not exist in this project."),
    );
  });
});

describe("stage time limits, cancel and failures (N-07, REQ-STU-025)", () => {
  it("keeps a timed-out stage's saved shots and marks the stage E_RUN_TIMEOUT", async () => {
    const s = setup({
      media: {
        frame: (timeMs, outPath) => {
          if (timeMs === 3500) return new Promise<Result<void>>(() => undefined);
          return writeFile(outPath, "x").then(() => ok(undefined));
        },
      },
    });
    // The frame at 3500 ms never resolves, so the stage always times out. The budget leaves room
    // for the earlier keyframe write and its checkpoint to finish even under parallel test load;
    // the hung frame keeps the stage from completing, so the timeout still fires reliably.
    const r = await run(s, undefined, { ...DEFAULT_ANALYSIS_CONFIG, stageTimeoutMs: 2000 });
    expect(stage(r.stages, "shots")).toMatchObject({ state: "failed", errorCode: "E_RUN_TIMEOUT" });
    expect(r.outcome).toBe("failed");
    expect(r.artifacts.shots).toHaveLength(3);
    expect(r.artifacts.shots[0]?.keyframeKeys).toEqual(["keyframes/p1/shot-1.jpg"]);
  });

  it("aborts an in-flight media call when the stage budget runs out", async () => {
    let aborted = false;
    const s = setup({
      media: {
        frame: (_timeMs, _outPath, signal) => {
          signal?.addEventListener("abort", () => {
            aborted = true;
          });
          return new Promise<Result<void>>(() => undefined);
        },
      },
    });
    const r = await run(s, undefined, { ...DEFAULT_ANALYSIS_CONFIG, stageTimeoutMs: 2000 });
    expect(stage(r.stages, "shots").errorCode).toBe("E_RUN_TIMEOUT");
    expect(aborted).toBe(true);
  });

  it("persists artifacts before writing the final stage record", async () => {
    const s = setup();
    const order: string[] = [];
    const putStage = s.repo.repo.putStage.bind(s.repo.repo);
    const putArtifacts = s.repo.repo.putArtifacts.bind(s.repo.repo);
    s.repo.repo.putStage = async (record) => {
      order.push(`stage:${record.stage}:${record.state}`);
      await putStage(record);
    };
    s.repo.repo.putArtifacts = async (id, artifacts) => {
      order.push("artifacts");
      await putArtifacts(id, artifacts);
    };
    await run(s);
    for (const name of STAGE_NAMES) {
      const done = order.lastIndexOf(`stage:${name}:done`);
      expect(done).toBeGreaterThan(-1);
      expect(order.lastIndexOf("artifacts", done - 1)).toBeGreaterThan(-1);
    }
  });

  it("marks the running stage cancelled when a cancel arrives mid-run", async () => {
    const holder: { repo?: { state: { cancel: boolean } } } = {};
    const s = setup({
      media: {
        frame: async (timeMs, outPath) => {
          if (timeMs === 1000 && holder.repo) holder.repo.state.cancel = true;
          await writeFile(outPath, "x");
          return ok(undefined);
        },
      },
    });
    holder.repo = s.repo;
    const r = await run(s);
    expect(r.outcome).toBe("cancelled");
    expect(stage(r.stages, "shots").state).toBe("cancelled");
    expect(stage(r.stages, "drafts").state).toBe("waiting");
    expect(r.artifacts.shots[0]?.keyframeKeys).toEqual(["keyframes/p1/shot-1.jpg"]);
  });

  it("clears a cancel left from an earlier run so the new run is not stopped (N-06)", async () => {
    const s = setup({ cancel: true });
    const r = await run(s);
    expect(r.outcome).toBe("done");
    expect(s.repo.state.cancel).toBe(false);
  });
});

describe("result shape", () => {
  it("returns one stage record per stage and the artifacts", async () => {
    const s = setup();
    const r = await run(s);
    expect(r.stages).toHaveLength(8);
    expect(r.artifacts.shots.map((x) => x.id)).toEqual(["shot-1", "shot-2", "shot-3"]);
  });
});

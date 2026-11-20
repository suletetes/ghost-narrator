import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project } from "../../core/src/index";
import { err, ok, type ErrorCode } from "../../core/src/result";
import { objectDescriptionCache } from "../src/cache";
import { FakeDrafter } from "../src/drafter/fake";
import {
  DEFAULT_ANALYSIS_CONFIG,
  runAnalysis,
  type AnalysisDeps,
  type AnalysisResult,
} from "../src/handler";
import { FakeMeasurer } from "../src/measure/fake";
import type { StageRecord } from "../src/stages";
import { fakeMedia, memoryRepository, memoryStore } from "./support/memory";

// F19: a stage whose every item failed must fail, so the project state does not advance.

const PROJECT: Project = {
  id: "p1",
  title: "Test clip",
  videoKey: "uploads/p1/source.mp4",
  durationMs: 0,
  state: "created",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const NOW = new Date("2026-01-01T00:00:00.000Z");
const VOICES = ["Joanna"];
const FIVE_CUTS = [1000, 2000, 3000, 4000];

let workDir = "";
beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "gn-core-fix-"));
});
afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

function setup(cuts: number[] = FIVE_CUTS) {
  const repo = memoryRepository(PROJECT, false);
  const store = memoryStore({ [PROJECT.videoKey]: new Uint8Array([1, 2, 3]) });
  const media = fakeMedia({ cuts: ok(cuts) });
  const drafter = new FakeDrafter();
  const measurer = new FakeMeasurer(store.store, VOICES);
  let counter = 0;
  const deps: AnalysisDeps = {
    repo: repo.repo,
    store: store.store,
    media: media.port,
    drafter,
    measurer,
    cache: objectDescriptionCache(store.store),
    modelId: "model-a",
    voiceIds: VOICES,
    newId: () => `id-${++counter}`,
    workDir,
    now: () => NOW,
    monotonicMs: () => performance.now(),
  };
  return { deps, repo, store };
}

type Setup = ReturnType<typeof setup>;

async function run(s: Setup): Promise<AnalysisResult> {
  const r = await runAnalysis(s.deps, DEFAULT_ANALYSIS_CONFIG, "p1");
  if (!r.ok) throw new Error(`run failed: ${r.error.code}`);
  return r.value;
}

function stageOf(stages: StageRecord[], name: string): StageRecord {
  const found = stages.find((s) => s.stage === name);
  if (!found) throw new Error(`no record for ${name}`);
  return found;
}

describe("F19 all-failed stages", () => {
  it("fails the draft stage with the dominant code when every shot failed", async () => {
    const plan: ErrorCode[] = [
      "E_VISION_INVALID",
      "E_VISION_INVALID",
      "E_VISION_UNAVAILABLE",
      "E_VISION_INVALID",
      "E_VISION_INVALID",
    ];
    const s = setup();
    s.deps.drafter = new FakeDrafter({
      draft: (_input, call) => err(plan[call - 1] ?? "E_VISION_INVALID", "x"),
    });
    const result = await run(s);
    expect(result.outcome).toBe("failed");
    expect(stageOf(result.stages, "drafts")).toMatchObject({
      state: "failed",
      errorCode: "E_VISION_INVALID",
    });
    expect(stageOf(result.stages, "drafts").failedShots).toHaveLength(5);
    expect(result.artifacts.cues.filter((c) => c.source === "shot")).toHaveLength(0);
    expect(stageOf(result.stages, "measure").state).toBe("waiting");
    expect(s.repo.state.project?.state).toBe("created");
  });

  it("fails the measure stage and keeps the project from advancing", async () => {
    const s = setup([]);
    s.deps.drafter = new FakeDrafter({ draft: () => ok({ text: "Fine.", confidence: 1 }) });
    s.deps.measurer = {
      measureAndRender: async () => err("E_POLLY", "Amazon Polly did not return audio."),
    };
    const result = await run(s);
    expect(result.outcome).toBe("failed");
    expect(stageOf(result.stages, "measure")).toMatchObject({
      state: "failed",
      errorCode: "E_POLLY",
    });
    expect(stageOf(result.stages, "measure").failedShots).toEqual([
      { shotId: "shot-1", errorCode: "E_POLLY" },
    ]);
    expect(result.artifacts.cues[0]?.measuredHash).toBeUndefined();
    // A failed run never reaches the state patches, so the project stays at its starting state.
    expect(s.repo.state.project?.state).toBe("created");
  });

  it("keeps the stage done when at least one critic review succeeds", async () => {
    const s = setup([3000]);
    s.deps.drafter = new FakeDrafter({
      critique: (_input, call) =>
        call === 1 ? err("E_VISION_UNAVAILABLE", "down") : ok({ findings: [] }),
    });
    const result = await run(s);
    expect(result.outcome).toBe("done");
    expect(stageOf(result.stages, "critic")).toMatchObject({
      state: "done",
      failedShots: [{ shotId: "shot-1", errorCode: "E_VISION_UNAVAILABLE" }],
    });
  });
});

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project } from "../../core/src/index";
import type { Interval } from "../../core/src/intervals";
import { ok } from "../../core/src/result";
import { objectDescriptionCache } from "../src/cache";
import { FakeDrafter } from "../src/drafter/fake";
import type { LumaSample } from "../src/ffmpeg/black";
import {
  DEFAULT_ANALYSIS_CONFIG,
  runAnalysis,
  type AnalysisDeps,
  type AnalysisResult,
} from "../src/handler";
import { FakeMeasurer } from "../src/measure/fake";
import { fakeMedia, memoryRepository, memoryStore } from "./support/memory";

// F20: a card id comes from its time span, so inserting another card cannot move an approval to a
// different card. syncCardCues keeps matching its cue by that id.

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
const DARK: LumaSample[] = [
  { ptsMs: 1500, luma: 0.02 },
  { ptsMs: 5500, luma: 0.03 },
];

let workDir = "";
beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "gn-core-fix-"));
});
afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

function setup(black: Interval[]) {
  const repo = memoryRepository(PROJECT, false);
  const store = memoryStore({ [PROJECT.videoKey]: new Uint8Array([1, 2, 3]) });
  const media = fakeMedia({ cuts: ok([]), black: ok(black), luma: ok(DARK) });
  const drafter = new FakeDrafter({ readCard: () => ok({ text: "CARD TEXT" }) });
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
  return deps;
}

async function run(deps: AnalysisDeps): Promise<AnalysisResult> {
  const r = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, "p1");
  if (!r.ok) throw new Error(`run failed: ${r.error.code}`);
  return r.value;
}

describe("F20 stable card ids", () => {
  it("keeps a card's id when an unrelated card is inserted before it", async () => {
    const before = await run(setup([{ start: 5000, end: 6000 }]));
    const after = await run(
      setup([
        { start: 1000, end: 2000 },
        { start: 5000, end: 6000 },
      ]),
    );

    const original = before.artifacts.cards[0];
    const sameSpan = after.artifacts.cards.find((c) => c.readAloud.start === 5000);
    const inserted = after.artifacts.cards.find((c) => c.readAloud.start === 1000);
    if (!original || !sameSpan || !inserted) throw new Error("expected three cards across runs");

    // With positional ids the second run's 5000-6000 card was "card-2" while the first run's was
    // "card-1", so this assertion fails on the old behaviour.
    expect(sameSpan.readAloud.id).toBe(original.readAloud.id);
    expect(sameSpan.readAloud.id).toBe("card-5000-6000");
    expect(inserted.readAloud.id).not.toBe(original.readAloud.id);
  });

  it("matches the card cue and frame by the same span-derived id", async () => {
    const result = await run(setup([{ start: 5000, end: 6000 }]));
    const card = result.artifacts.cards[0];
    if (!card) throw new Error("expected one card");
    expect(card.frameKey).toBe(`frames/p1/${card.readAloud.id}.jpg`);
    const cue = result.artifacts.cues.find((c) => c.id === card.readAloud.id);
    expect(cue).toMatchObject({ source: "title-card", anchor: 5000, text: "CARD TEXT" });
  });
});

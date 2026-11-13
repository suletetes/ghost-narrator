// @vitest-environment node
import { describe, expect, it } from "vitest";
import { frameRateOf, playableCues, timelineBlocks } from "../components/studio/studio-model";
import type { StudioData } from "../components/studio/studio-model";

const DATA: StudioData = {
  project: { title: "Clip", state: "in-review", durationMs: 60_000 },
  cues: [
    {
      id: "c1",
      shotId: "s1",
      text: "A door opens.",
      status: "approved",
      duration: 900,
      version: 1,
      anchor: 4000,
      confidence: 0.9,
    },
    {
      id: "c2",
      shotId: "s1",
      text: "The letter is read.",
      status: "extended",
      duration: 2500,
      version: 1,
      anchor: 20_000,
      confidence: 0.9,
    },
    {
      id: "c3",
      shotId: "s1",
      text: "Draft only.",
      status: "draft",
      duration: 800,
      version: 1,
      anchor: 30_000,
      confidence: 0.5,
    },
  ],
  timeline: {
    version: 1,
    speech: [{ id: "sp1", start: 0, end: 2000 }],
    readAloud: [
      { id: "r1", text: "THE END", start: 50_000, end: 52_000, flagged: false, textNotRead: false },
    ],
    shots: [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }],
  },
  schedule: {
    placed: [{ cueId: "c1", start: 4000, end: 4900 }],
    pauses: [{ cueId: "c2", at: 20_000, duration: 2500 }],
  },
  videoUrl: null,
};

describe("studio timeline blocks", () => {
  it("gives speech, read-aloud, placed cues and pauses a lane and a text label", () => {
    const blocks = timelineBlocks(DATA);
    expect(blocks.map((b) => b.lane).sort()).toEqual(["cues", "pauses", "read-aloud", "speech"]);
    expect(blocks.find((b) => b.id === "cue-c1")?.label).toBe("Cue 1, approved");
    expect(blocks.find((b) => b.id === "pause-c2")).toMatchObject({
      start: 20_000,
      end: 22_500,
      label: "Pause for Cue 2, extended",
    });
  });

  it("gives no cue or pause blocks when nothing is scheduled yet", () => {
    const blocks = timelineBlocks({ ...DATA, schedule: null });
    expect(blocks.filter((b) => b.lane === "cues" || b.lane === "pauses")).toEqual([]);
  });
});

describe("frame rate", () => {
  it("uses the recorded rate, and says when it assumes 30 per second", () => {
    expect(frameRateOf({ frameRateNumerator: 30000, frameRateDenominator: 1001 })).toEqual({
      rate: { numerator: 30000, denominator: 1001 },
      assumed: false,
    });
    expect(frameRateOf({})).toEqual({
      rate: { numerator: 30, denominator: 1 },
      assumed: true,
    });
  });
});

describe("playable cues for Listen mode (AC-STU-7)", () => {
  it("plays approved cues at their scheduled start and extended cues at their pause", () => {
    const r = playableCues(DATA, { c1: "https://a/c1.mp3", c2: "https://a/c2.mp3" });
    expect(r.missing).toEqual([]);
    expect(r.cues).toEqual([
      {
        id: "c1",
        text: "A door opens.",
        start: 4000,
        duration: 900,
        extended: false,
        audioUrl: "https://a/c1.mp3",
      },
      {
        id: "c2",
        text: "The letter is read.",
        start: 20_000,
        duration: 2500,
        extended: true,
        audioUrl: "https://a/c2.mp3",
      },
    ]);
  });

  it("never plays a draft and names the cues whose audio is missing", () => {
    const r = playableCues(DATA, { c2: "https://a/c2.mp3" });
    expect(r.cues.map((c) => c.id)).toEqual(["c2"]);
    expect(r.missing).toEqual(["c1"]);
  });
});

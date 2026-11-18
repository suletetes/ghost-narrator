import type { Schedule } from "@ghost-narrator/core";
import { describe, expect, it } from "vitest";
import { blockedCues, canListen, playableCuesForExport } from "../components/export/export-logic";
import type { ExportView } from "../components/export/export-logic";

// REQ-EXP-007: the export page prepares the same described player the studio uses. The audio links
// are short lived, so the view only says whether there is something to play; the links are passed in
// when listening starts.

const schedule: Schedule = {
  placed: [{ cueId: "c1", start: 1000, end: 1900 }],
  pauses: [{ cueId: "c2", at: 6000, duration: 2500 }],
  unplaced: ["c3"],
  reasons: { c3: "no-gap" },
};

function view(overrides: Partial<ExportView> = {}): ExportView {
  return {
    cues: [
      { id: "c1", text: "A door opens.", status: "approved", duration: 900 },
      { id: "c2", text: "The letter is read.", status: "extended", duration: 2500 },
      { id: "c3", text: "Rain starts.", status: "approved", duration: 800 },
      { id: "c4", text: "A draft.", status: "draft", duration: 700 },
    ],
    schedule,
    videoUrl: "https://cdn.test/clip.mp4",
    ...overrides,
  };
}

describe("listen availability (REQ-EXP-007)", () => {
  it("is true when the view has a video and a cue to narrate", () => {
    expect(canListen(view())).toBe(true);
  });

  it("is false when no video is stored, whatever the cues", () => {
    expect(canListen(view({ videoUrl: null }))).toBe(false);
    expect(canListen(view({ videoUrl: undefined }))).toBe(false);
  });

  it("is false when there is no approved or extended cue", () => {
    expect(canListen(view({ cues: [{ id: "c4", text: "A draft.", status: "draft" }] }))).toBe(
      false,
    );
  });
});

describe("playable cues for the export player (REQ-EXP-007)", () => {
  it("pairs placed and paused cues with their audio links", () => {
    const result = playableCuesForExport(view(), {
      c1: "https://cdn.test/c1.mp3",
      c2: "https://cdn.test/c2.mp3",
    });
    expect(result.missing).toEqual([]);
    expect(result.cues).toEqual([
      {
        id: "c1",
        text: "A door opens.",
        start: 1000,
        duration: 900,
        extended: false,
        audioUrl: "https://cdn.test/c1.mp3",
      },
      {
        id: "c2",
        text: "The letter is read.",
        start: 6000,
        duration: 2500,
        extended: true,
        audioUrl: "https://cdn.test/c2.mp3",
      },
    ]);
  });

  it("lists a placed cue whose link was not returned as missing, and does not play it", () => {
    const result = playableCuesForExport(view(), { c1: "https://cdn.test/c1.mp3" });
    expect(result.missing).toEqual(["c2"]);
    expect(result.cues.map((c) => c.id)).toEqual(["c1"]);
  });

  it("skips drafts, rejected cues and approved cues the schedule did not place", () => {
    const withRejected = view();
    withRejected.cues.push({ id: "c5", text: "Rejected.", status: "rejected", duration: 500 });
    const result = playableCuesForExport(withRejected, {
      c1: "https://cdn.test/c1.mp3",
      c2: "https://cdn.test/c2.mp3",
      c3: "https://cdn.test/c3.mp3",
      c4: "https://cdn.test/c4.mp3",
      c5: "https://cdn.test/c5.mp3",
    });
    expect(result.cues.map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(result.missing).toEqual([]);
  });

  it("plays nothing before the project has a schedule", () => {
    const result = playableCuesForExport(view({ schedule: null }), {
      c1: "https://cdn.test/c1.mp3",
    });
    expect(result).toEqual({ cues: [], missing: [] });
  });

  it("uses the links it is given and keeps the export block list unchanged", () => {
    const result = playableCuesForExport(view(), { c1: "https://short-lived.test/c1.mp3" });
    expect(result.cues[0]?.audioUrl).toBe("https://short-lived.test/c1.mp3");
    expect(blockedCues(view())).toEqual([
      {
        id: "c3",
        text: "Rain starts.",
        reason: "No gap near this shot is long enough for the cue.",
      },
    ]);
  });
});

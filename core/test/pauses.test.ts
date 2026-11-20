import { describe, expect, it } from "vitest";
import { DEFAULT_SCHEDULER_CONFIG } from "../src/config";
import type { Cue, PlacedCue } from "../src/index";
import { placePauses } from "../src/pauses";
import { schedule } from "../src/scheduler";

// AC-SCH-5, AC-SCH-6, REQ-SCH-008, REQ-SCH-009, REQ-SCH-017, REQ-SCH-018, REQ-SCH-020, REQ-SCH-021.

const config = { ...DEFAULT_SCHEDULER_CONFIG, toleranceMs: 1000 };
const base = { durationMs: 20000, speech: [], readAloud: [], config };

function extended(id: string, anchor: number, duration: number): Cue {
  return {
    id,
    shotId: "s0",
    text: id,
    anchor,
    duration,
    status: "extended",
    confidence: 1,
  };
}

describe("placePauses (AC-SCH-5)", () => {
  it("puts a pause at its anchor when no speech or placed cue is near", () => {
    const r = placePauses(base, [], [extended("p1", 5000, 1200)]);
    expect(r.pauses).toEqual([{ cueId: "p1", at: 5000, duration: 1200 }]);
    expect(r.unplaced).toEqual([]);
  });

  it("never puts the pause window inside speech, and takes the earlier fit", () => {
    // Speech 4990 to 5010 covers the anchor. 4990 would overlap the 1200 ms window, so 5010 is
    // the earliest point where the whole pause fits.
    const r = placePauses(
      { ...base, speech: [{ start: 4990, end: 5010 }] },
      [],
      [extended("p1", 5000, 1200)],
    );
    expect(r.pauses).toEqual([{ cueId: "p1", at: 5010, duration: 1200 }]);
  });

  it("does not put the pause inside a read-aloud block", () => {
    const block = {
      id: "t1",
      text: "t",
      start: 4000,
      end: 6000,
      flagged: false,
      textNotRead: false,
    };
    const r = placePauses({ ...base, readAloud: [block] }, [], [extended("p1", 5000, 1200)]);
    const at = r.pauses[0]?.at ?? -1;
    expect(at <= 4000 || at >= 6000).toBe(true);
  });
});

describe("placePauses order of failures (N-14)", () => {
  it("returns pause-max for a pause over the per-pause maximum", () => {
    const r = placePauses(base, [], [extended("p1", 5000, config.pauseMaxMs + 1)]);
    expect(r.pauses).toEqual([]);
    expect(r.unplaced).toEqual([{ cueId: "p1", reason: "pause-max" }]);
  });

  it("returns pause-budget when the budget left after earlier pauses is too small", () => {
    const tight = { ...config, pauseBudgetMs: 2000 };
    const r = placePauses(
      { ...base, config: tight },
      [],
      [extended("p1", 5000, 1500), extended("p2", 12000, 1000)],
    );
    expect(r.pauses.map((p) => p.cueId)).toEqual(["p1"]);
    expect(r.unplaced).toEqual([{ cueId: "p2", reason: "pause-budget" }]);
  });

  it("checks the maximum before the budget", () => {
    const tight = { ...config, pauseMaxMs: 1000, pauseBudgetMs: 500 };
    const r = placePauses({ ...base, config: tight }, [], [extended("p1", 5000, 1500)]);
    expect(r.unplaced).toEqual([{ cueId: "p1", reason: "pause-max" }]);
  });

  it("returns outside-tolerance when no point within tolerance is free (AC-SCH-6)", () => {
    // The placed cue covers 4000 to 6000 with margin 250, so every point from 3750 to 6250 is blocked.
    const placed: PlacedCue[] = [{ cueId: "c1", start: 4000, end: 6000 }];
    const r = placePauses(base, placed, [extended("p1", 5000, 1200)]);
    expect(r.pauses).toEqual([]);
    expect(r.unplaced).toEqual([{ cueId: "p1", reason: "outside-tolerance" }]);
  });

  it("stops the search at the clip edges, so a huge tolerance does not loop for billions of steps", () => {
    // The placed cue covers the whole clip, so no point inside it is free.
    const placed: PlacedCue[] = [{ cueId: "c1", start: 0, end: 20000 }];
    const huge = { ...config, toleranceMs: 1_000_000_000 };
    const r = placePauses({ ...base, config: huge }, placed, [extended("p1", 5000, 1200)]);
    expect(r.pauses).toEqual([]);
    expect(r.unplaced).toEqual([{ cueId: "p1", reason: "outside-tolerance" }]);
  });

  it("keeps the whole pause window clear of a placed cue, not just its start (BUG-001)", () => {
    const placed: PlacedCue[] = [{ cueId: "c1", start: 5000, end: 6000 }];
    const r = placePauses(base, placed, [extended("p1", 2000, 3100)]);
    const at = r.pauses[0]?.at ?? -1;
    expect(r.unplaced).toEqual([]);
    // The window must end by 4750 (cue start minus margin) rather than start at 2000 and cut in.
    expect(at + 3100 <= 4750 || at >= 6250).toBe(true);
  });

  it("does not overlap two extended pauses (BUG-001)", () => {
    const r = placePauses(base, [], [extended("p1", 5000, 1500), extended("p2", 5500, 1500)]);
    expect(r.pauses).toHaveLength(2);
    const [a, b] = r.pauses;
    expect(
      (a as { at: number; duration: number }).at + (a as { duration: number }).duration <=
        (b as { at: number }).at ||
        (b as { at: number; duration: number }).at + (b as { duration: number }).duration <=
          (a as { at: number }).at,
    ).toBe(true);
  });

  it("ignores an extended title-card cue, which is placed at its block (BUG-003)", () => {
    const card: Cue = {
      id: "t1",
      shotId: "s0",
      text: "Title",
      anchor: 5000,
      duration: 1500,
      status: "extended",
      confidence: 1,
      source: "title-card",
    };
    expect(placePauses(base, [], [card])).toEqual({ pauses: [], unplaced: [] });
  });

  it("keeps a pause clear of a placed cue's margin (AC-SCH-6)", () => {
    const placed: PlacedCue[] = [{ cueId: "c1", start: 4000, end: 6000 }];
    const r = placePauses(base, placed, [extended("p1", 5000, 1200)]);
    expect(r.unplaced).toEqual([{ cueId: "p1", reason: "outside-tolerance" }]);
    const far = placePauses({ ...base, config: { ...config, toleranceMs: 2000 } }, placed, [
      extended("p1", 5000, 1200),
    ]);
    const at = far.pauses[0]?.at ?? -1;
    expect(at <= 3750 || at >= 6250).toBe(true);
  });
});

describe("schedule with pauses", () => {
  it("reports a pause over the maximum as pause-max through schedule", () => {
    const r = schedule({
      ...base,
      shots: [{ id: "s0", start: 0, end: 20000, keyframeKeys: [] }],
      cues: [extended("p1", 5000, config.pauseMaxMs + 1)],
    });
    expect(r).toMatchObject({ ok: true, value: { reasons: { p1: "pause-max" } } });
  });
});

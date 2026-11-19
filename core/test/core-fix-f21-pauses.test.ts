import { describe, expect, it } from "vitest";
import { DEFAULT_SCHEDULER_CONFIG } from "../src/config";
import type { Cue } from "../src/index";
import { placePauses } from "../src/pauses";

// F21: feasibility must cover the whole [at, at+duration) window, not just the start instant.
// The failure reasons stay in the order pause-max, pause-budget, outside-tolerance.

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

describe("F21 pause window feasibility", () => {
  it("moves a pause past speech that begins just after the start instant", () => {
    // The start 4800 is outside speech, but the 1200 ms window [4800, 6000) crosses [5000, 5600).
    // The point check accepted 4800; the window check must reject it and take 5600.
    const r = placePauses(
      { ...base, speech: [{ start: 5000, end: 5600 }] },
      [],
      [extended("p1", 4800, 1200)],
    );
    expect(r.pauses).toEqual([{ cueId: "p1", at: 5600, duration: 1200 }]);
    expect(r.unplaced).toEqual([]);
  });

  it("starts at the end of a block rather than overlapping it from inside", () => {
    // Speech covers the anchor. 4990 would pass a point check but its window still overlaps the
    // block; 5010 starts exactly where the block ends and is the first valid start.
    const r = placePauses(
      { ...base, speech: [{ start: 4990, end: 5010 }] },
      [],
      [extended("p1", 5000, 1200)],
    );
    expect(r.pauses).toEqual([{ cueId: "p1", at: 5010, duration: 1200 }]);
  });

  it("does not let the window run past the end of the clip", () => {
    // 19500 is inside the clip, but a 1200 ms window would end at 20700. The last valid start is
    // 18800, reached at the closest distance of 700 ms.
    const r = placePauses(base, [], [extended("p1", 19500, 1200)]);
    expect(r.pauses).toEqual([{ cueId: "p1", at: 18800, duration: 1200 }]);
  });

  it("reports outside-tolerance when no whole window is clear", () => {
    const r = placePauses(
      { ...base, speech: [{ start: 0, end: 20000 }] },
      [],
      [extended("p1", 5000, 1200)],
    );
    expect(r.pauses).toEqual([]);
    expect(r.unplaced).toEqual([{ cueId: "p1", reason: "outside-tolerance" }]);
  });

  it("keeps the failure reason order pause-max, pause-budget, outside-tolerance", () => {
    const tight = { ...config, pauseBudgetMs: 2000 };
    const r = placePauses(
      { ...base, config: tight, speech: [{ start: 10000, end: 16000 }] },
      [],
      [
        extended("too-long", 5000, tight.pauseMaxMs + 1),
        extended("no-budget", 6000, tight.pauseBudgetMs + 500),
        extended("no-room", 13000, 1000),
      ],
    );
    expect(r.unplaced).toEqual([
      { cueId: "too-long", reason: "pause-max" },
      { cueId: "no-budget", reason: "pause-budget" },
      { cueId: "no-room", reason: "outside-tolerance" },
    ]);
  });

  it("stays deterministic for the same inputs", () => {
    const input = { ...base, speech: [{ start: 3000, end: 4200 }] };
    const cues = [extended("a", 5000, 1500), extended("b", 12000, 800)];
    expect(placePauses(input, [], cues)).toEqual(placePauses(input, [], cues));
  });
});

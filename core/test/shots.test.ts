import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildShots, keyframeTimeMs, mergeCuts } from "../src/shots";
import type { Shot } from "../src/index";

// AC-SHT-1 and REQ-SHT-002, REQ-SHT-003, SA-009, SA-010.

describe("mergeCuts (AC-SHT-1, REQ-SHT-002)", () => {
  it("collapses a cluster of close cuts to its first cut", () => {
    expect(mergeCuts([1000, 1400, 1700, 5000], 1000)).toEqual([1000, 5000]);
  });

  it("lets a cluster chain: each neighbour is closer than the window to the one before", () => {
    // 1000 to 1900 is 900 ms, 1900 to 2800 is 900 ms, so all three form one cluster.
    expect(mergeCuts([1000, 1900, 2800], 1000)).toEqual([1000]);
  });

  it("keeps cuts exactly one window apart", () => {
    expect(mergeCuts([0, 1000, 2000], 1000)).toEqual([0, 1000, 2000]);
  });

  it("returns an empty list for no cuts", () => {
    expect(mergeCuts([], 1000)).toEqual([]);
  });
});

describe("buildShots (AC-SHT-1, REQ-SHT-003)", () => {
  it("gives one shot covering the whole clip when there are no cuts", () => {
    const shots = buildShots([], 5000);
    expect(shots.map((s) => [s.start, s.end])).toEqual([[0, 5000]]);
  });

  it("splits the clip at each cut", () => {
    const shots = buildShots([2000], 5000);
    expect(shots.map((s) => [s.start, s.end])).toEqual([
      [0, 2000],
      [2000, 5000],
    ]);
  });

  it("ignores cuts at 0, at the duration and beyond it", () => {
    const shots = buildShots([0, 5000, 9000], 5000);
    expect(shots.map((s) => [s.start, s.end])).toEqual([[0, 5000]]);
  });

  it("property: shots cover [0, duration) with no gap or overlap for any sorted cut list", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 9999 }), { maxLength: 30 }),
        fc.integer({ min: 1, max: 10000 }),
        (raw, duration) => {
          const cuts = raw.filter((c) => c < duration).sort((a, b) => a - b);
          const shots = buildShots(cuts, duration);
          expect(shots[0]?.start).toBe(0);
          expect(shots[shots.length - 1]?.end).toBe(duration);
          for (let i = 0; i < shots.length; i++) {
            const s = shots[i] as Shot;
            expect(s.start).toBeLessThan(s.end);
            if (i + 1 < shots.length) expect(s.end).toBe((shots[i + 1] as Shot).start);
          }
        },
      ),
    );
  });
});

describe("keyframeTimeMs (SA-010)", () => {
  it("is the midpoint of the shot", () => {
    expect(keyframeTimeMs({ id: "s1", start: 0, end: 1000, keyframeKeys: [] })).toBe(500);
  });

  it("stays inside a one millisecond shot", () => {
    expect(keyframeTimeMs({ id: "s2", start: 2000, end: 2001, keyframeKeys: [] })).toBe(2000);
  });
});

import { describe, expect, it } from "vitest";
import { FIXTURE_BUNDLE } from "./fixture-bundle";
import { clampTime, cuesStartingBetween, currentCue, listenCues } from "./listen";
import { applyDecision, initialReview } from "./review";
import type { ReviewState } from "./review";

/** Approve every Draft cue the lifecycle accepts, one decision each (test helper). */
function approveEveryCue(state: ReviewState, at: string): ReviewState {
  let next = state;
  for (const c of state.cues) {
    if (c.status !== "draft") continue;
    const r = applyDecision(next, c.id, "approve", at);
    if (r.ok) next = r.value;
  }
  return next;
}

const AT = "2026-01-01T00:00:00.000Z";

describe("listen cues", () => {
  it("plays nothing until a cue is approved", () => {
    expect(listenCues(initialReview(FIXTURE_BUNDLE))).toEqual([]);
  });

  it("plays only approved and placed cues, in time order", () => {
    const cues = listenCues(approveEveryCue(initialReview(FIXTURE_BUNDLE), AT));
    expect(cues.map((c) => c.id)).toEqual(["c1", "c2", "c4"]);
    expect(cues.every((c) => c.status === "approved")).toBe(true);
  });

  it("drops a cue that was rejected after approval", () => {
    const all = approveEveryCue(initialReview(FIXTURE_BUNDLE), AT);
    const r = applyDecision(all, "c1", "reject", AT, { note: "Style" });
    if (!r.ok) throw new Error("setup");
    expect(listenCues(r.value).map((c) => c.id)).not.toContain("c1");
  });

  it("finds cues that start inside a tick window", () => {
    const cues = listenCues(approveEveryCue(initialReview(FIXTURE_BUNDLE), AT));
    const first = cues[0]!;
    expect(cuesStartingBetween(cues, first.startMs - 1, first.startMs)).toEqual([first]);
    expect(cuesStartingBetween(cues, first.startMs, first.startMs + 1)).toEqual([]);
  });

  it("returns the current cue and clamps time", () => {
    const cues = listenCues(approveEveryCue(initialReview(FIXTURE_BUNDLE), AT));
    expect(currentCue(cues, 0)).toBeNull();
    expect(currentCue(cues, 59000)?.id).toBe("c4");
    expect(clampTime(-5, 100)).toBe(0);
    expect(clampTime(500, 100)).toBe(100);
  });
});

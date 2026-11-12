import { describe, expect, it } from "vitest";
import { STAGES, draftsVisible, stageStates, stageSummary } from "./analysis";

describe("analysis stages", () => {
  it("marks done, running and waiting around the current stage", () => {
    const s = stageStates(3);
    expect(s.map((x) => x.state)).toEqual([
      "done",
      "done",
      "running",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
    ]);
    expect(s[2]?.name).toBe("Title cards");
  });
  it("finishes every stage past the last", () => {
    expect(stageStates(STAGES.length + 1).every((x) => x.state === "done")).toBe(true);
    expect(stageSummary(STAGES.length + 1)).toMatch(/All 8 stages/);
  });
  it("describes the running stage without a percentage", () => {
    expect(stageSummary(3)).toBe("Stage 3 of 8, Title cards, running.");
    expect(stageSummary(3)).not.toMatch(/%/);
  });
  it("shows drafts from stage 5", () => {
    expect(draftsVisible(4)).toBe(false);
    expect(draftsVisible(5)).toBe(true);
  });
});

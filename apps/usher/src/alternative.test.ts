import { describe, expect, it } from "vitest";
import { classifyAlternative } from "./alternative.ts";

describe("classifyAlternative", () => {
  it("passes a video with a descriptions track", () => {
    expect(classifyAlternative({ hasDescriptionsTrack: true }).failsRun).toBe(false);
  });

  it("accepts an explicit data-usher-alt marker as a documented alternative", () => {
    const r = classifyAlternative({ hasDescriptionsTrack: false, dataUsherAlt: "#transcript" });
    expect(r).toEqual({ kind: "explicit", severity: "note", failsRun: false });
  });

  it("does not let aria-describedby hide a missing description track", () => {
    const r = classifyAlternative({ hasDescriptionsTrack: false, ariaDescribedBy: "hint" });
    expect(r.failsRun).toBe(true);
    expect(r.kind).toBe("info-only");
  });

  it("fails a video with an empty data-usher-alt marker", () => {
    const r = classifyAlternative({ hasDescriptionsTrack: false, dataUsherAlt: "  " });
    expect(r.failsRun).toBe(true);
  });

  it("fails a video with nothing", () => {
    const r = classifyAlternative({ hasDescriptionsTrack: false });
    expect(r).toEqual({ kind: "none", severity: "error", failsRun: true });
  });
});

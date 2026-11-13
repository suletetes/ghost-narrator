import { describe, expect, it } from "vitest";
import { parseVtt } from "@ghost-narrator/core";
import { FIXTURE_BUNDLE } from "./fixture-bundle";
import {
  applyDecision,
  exportApprovedVtt,
  initialReview,
  keyToAction,
  placementFor,
  reviewSummary,
} from "./review";

const NOW = "2026-01-01T00:00:00.000Z";

function approve(state: ReturnType<typeof initialReview>, id: string) {
  const r = applyDecision(state, id, "approve", NOW);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
}

describe("applyDecision", () => {
  it("approves a measured draft through the core lifecycle and records a decision", () => {
    const s = approve(initialReview(FIXTURE_BUNDLE), "c1");
    expect(s.cues.find((c) => c.id === "c1")?.status).toBe("approved");
    expect(s.decisions).toHaveLength(1);
    expect(s.decisions[0]).toMatchObject({ cueId: "c1", action: "approve", from: "draft" });
  });

  it("refuses to approve a cue whose duration is out of date", () => {
    const r = applyDecision(initialReview(FIXTURE_BUNDLE), "c5", "approve", NOW);
    expect(r.ok).toBe(false);
  });

  it("rejects a draft and restores a rejected cue to draft", () => {
    const rejected = applyDecision(initialReview(FIXTURE_BUNDLE), "c2", "reject", NOW);
    if (!rejected.ok) throw new Error("reject failed");
    expect(rejected.value.cues.find((c) => c.id === "c2")?.status).toBe("rejected");
    const back = applyDecision(rejected.value, "c2", "restore", NOW);
    if (!back.ok) throw new Error("restore failed");
    expect(back.value.cues.find((c) => c.id === "c2")?.status).toBe("draft");
    expect(back.value.decisions).toHaveLength(2);
  });

  it("does not change the input state", () => {
    const s = initialReview(FIXTURE_BUNDLE);
    approve(s, "c1");
    expect(s.cues.every((c) => c.status === "draft")).toBe(true);
    expect(s.decisions).toHaveLength(0);
  });

  it("returns an error for an unknown cue", () => {
    expect(applyDecision(initialReview(FIXTURE_BUNDLE), "nope", "approve", NOW).ok).toBe(false);
  });
});

describe("placement and summary", () => {
  it("shows draft cues as not scheduled", () => {
    expect(placementFor(initialReview(FIXTURE_BUNDLE), "c1")).toEqual({ kind: "not-scheduled" });
  });

  it("places an approved cue at its anchor when the gap is open (algorithm 2, ADR 0014)", () => {
    const p = placementFor(approve(initialReview(FIXTURE_BUNDLE), "c1"), "c1");
    expect(p).toEqual({ kind: "placed", start: 1000, end: 3500 });
  });

  it("reports an approved cue inside speech as unplaced with a reason", () => {
    const p = placementFor(approve(initialReview(FIXTURE_BUNDLE), "c3"), "c3");
    expect(p).toEqual({ kind: "unplaced", reason: "outside-tolerance" });
  });

  it("counts reviewed, draft and unplaced cues", () => {
    let s = approve(initialReview(FIXTURE_BUNDLE), "c1");
    s = approve(s, "c3");
    const r = applyDecision(s, "c2", "reject", NOW);
    if (!r.ok) throw new Error("reject failed");
    expect(reviewSummary(r.value)).toEqual({
      total: 5,
      reviewed: 3,
      draft: 2,
      approved: 2,
      rejected: 1,
      unplaced: 1,
      readyToExport: false,
    });
  });
});

describe("exportApprovedVtt", () => {
  it("writes no cue for an all-draft bundle", () => {
    const out = exportApprovedVtt(initialReview(FIXTURE_BUNDLE));
    expect(out.cueCount).toBe(0);
  });

  it("writes exactly the approved and placed cues", () => {
    let s = approve(initialReview(FIXTURE_BUNDLE), "c1");
    s = approve(s, "c4");
    const rej = applyDecision(s, "c2", "reject", NOW);
    if (!rej.ok) throw new Error("reject failed");
    const out = exportApprovedVtt(rej.value);
    expect(out.cueCount).toBe(2);
    const parsed = parseVtt(out.vtt);
    expect(parsed.ok).toBe(true);
    expect(out.vtt).toContain("A ship rocks at anchor");
    expect(out.vtt).toContain("The door opens onto an empty hall.");
    expect(out.vtt).not.toContain("long coat");
    expect(out.vtt).not.toContain("folded letter");
  });

  it("leaves out an approved cue that is unplaced", () => {
    const out = exportApprovedVtt(approve(initialReview(FIXTURE_BUNDLE), "c3"));
    expect(out.cueCount).toBe(0);
    expect(out.vtt).not.toContain("folded letter");
  });
});

describe("keyToAction", () => {
  const base = {
    key: "a",
    repeat: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    inTextField: false,
    inCueList: true,
    singleKeyOn: true,
  };

  it("maps A to approve on a draft and to restore on a rejected cue", () => {
    expect(keyToAction({ ...base }, "draft")).toBe("approve");
    expect(keyToAction({ ...base }, "rejected")).toBe("restore");
  });

  it("maps R to reject on draft, approved and extended cues only", () => {
    expect(keyToAction({ ...base, key: "r" }, "draft")).toBe("reject");
    expect(keyToAction({ ...base, key: "r" }, "approved")).toBe("reject");
    expect(keyToAction({ ...base, key: "r" }, "rejected")).toBeNull();
  });

  it("ignores key repeat so a held key cannot decide twice", () => {
    expect(keyToAction({ ...base, repeat: true }, "draft")).toBeNull();
  });

  it("ignores letters in text fields, outside the cue list, with modifiers, or when switched off", () => {
    expect(keyToAction({ ...base, inTextField: true }, "draft")).toBeNull();
    expect(keyToAction({ ...base, inCueList: false }, "draft")).toBeNull();
    expect(keyToAction({ ...base, ctrlKey: true }, "draft")).toBeNull();
    expect(keyToAction({ ...base, metaKey: true }, "draft")).toBeNull();
    expect(keyToAction({ ...base, altKey: true }, "draft")).toBeNull();
    expect(keyToAction({ ...base, shiftKey: true }, "draft")).toBeNull();
    expect(keyToAction({ ...base, singleKeyOn: false }, "draft")).toBeNull();
  });

  it("ignores other keys", () => {
    expect(keyToAction({ ...base, key: "x" }, "draft")).toBeNull();
  });
});

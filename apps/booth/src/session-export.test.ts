import { describe, expect, it } from "vitest";
import { auditCsv, auditRows, sidecarJson, vtt } from "./exports";
import { BUNDLE_LABEL, FIXTURE_BUNDLE } from "./fixture-bundle";
import {
  applyDecision,
  approveAll,
  approveAllPlan,
  initialReview,
  rejectNote,
  remeasureEstimate,
  reviewSummary,
} from "./review";
import { STUDIO_SESSION_KEY, loadSession, parseSession, saveSession } from "./session";
import { memoryStore } from "./storage";

const AT = "2026-01-01T00:00:00.000Z";

describe("approve all gate", () => {
  it("approves only the Draft cues the lifecycle accepts and names the ones it refuses", () => {
    const state = initialReview(FIXTURE_BUNDLE);
    const plan = approveAllPlan(state, AT);
    expect(plan.eligible).toEqual(["c1", "c2", "c3", "c4"]);
    expect(plan.blocked.map((b) => b.cueId)).toEqual(["c5"]);
    expect(plan.blocked[0]?.reason).toMatch(/out of date/);
    const after = approveAll(state, AT);
    expect(after.cues.filter((c) => c.status === "approved")).toHaveLength(4);
    expect(after.decisions).toHaveLength(4);
    expect(after.cues.find((c) => c.id === "c5")?.status).toBe("draft");
  });

  it("never touches rejected cues", () => {
    const rejected = applyDecision(initialReview(FIXTURE_BUNDLE), "c1", "reject", AT);
    if (!rejected.ok) throw new Error("setup");
    expect(approveAllPlan(rejected.value, AT).eligible).not.toContain("c1");
  });
});

describe("estimate and reasons", () => {
  it("lets a stale cue be approved after a labelled estimate", () => {
    const state = initialReview(FIXTURE_BUNDLE);
    expect(applyDecision(state, "c5", "approve", AT).ok).toBe(false);
    const re = remeasureEstimate(state, "c5");
    if (!re.ok) throw new Error("setup");
    expect(applyDecision(re.value, "c5", "approve", AT).ok).toBe(true);
  });

  it("builds a reject note and refuses an empty Other", () => {
    expect(rejectNote("too-long", "").ok).toBe(true);
    expect(rejectNote("other", "  ").ok).toBe(false);
    expect(rejectNote("nope", "").ok).toBe(false);
    expect(rejectNote("style", "x".repeat(300)).ok).toBe(false);
    const n = rejectNote("style", "too florid");
    expect(n.ok && n.value).toBe("Style or tone: too florid");
  });

  it("stores the note on the decision", () => {
    const r = applyDecision(initialReview(FIXTURE_BUNDLE), "c1", "reject", AT, { note: "Style" });
    expect(r.ok && r.value.decisions[0]?.note).toBe("Style");
  });

  it("edits through the core lifecycle", () => {
    const r = applyDecision(initialReview(FIXTURE_BUNDLE), "c1", "edit", AT, { newText: " New. " });
    expect(r.ok && r.value.cues[0]?.text).toBe("New.");
    expect(r.ok && r.value.decisions[0]?.previousText).toContain("ship");
  });
});

describe("session storage", () => {
  it("round-trips a review and feeds Export and Audit", () => {
    const store = memoryStore();
    const s0 = initialReview(FIXTURE_BUNDLE);
    const r = approveAll(s0, AT);
    expect(saveSession(store, STUDIO_SESSION_KEY, r)).toBe(true);
    const back = loadSession(store, STUDIO_SESSION_KEY, FIXTURE_BUNDLE);
    expect(reviewSummary(back).approved).toBe(4);
    expect(auditRows(back)).toHaveLength(4);
  });

  it("falls back to the initial review on bad or mismatched data", () => {
    expect(parseSession("{bad", FIXTURE_BUNDLE).decisions).toEqual([]);
    expect(
      parseSession(JSON.stringify({ cues: [], decisions: [] }), FIXTURE_BUNDLE).cues,
    ).toHaveLength(5);
    const s = initialReview(FIXTURE_BUNDLE);
    const forged = JSON.stringify({
      cues: s.cues,
      decisions: [
        { id: "d1", cueId: "zzz", action: "approve", at: AT, from: "draft", to: "approved" },
      ],
    });
    expect(parseSession(forged, FIXTURE_BUNDLE).decisions).toEqual([]);
  });

  it("rejects an approved cue that has no matching decision", () => {
    const s = initialReview(FIXTURE_BUNDLE);
    const edited = JSON.stringify({
      cues: s.cues.map((c, i) => (i === 0 ? { ...c, status: "approved" } : c)),
      decisions: [],
    });
    expect(reviewSummary(parseSession(edited, FIXTURE_BUNDLE)).approved).toBe(0);
  });

  it("rejects a status that disagrees with the last decision", () => {
    const r = approveAll(initialReview(FIXTURE_BUNDLE), AT);
    const tampered = JSON.stringify({
      cues: r.cues.map((c, i) => (i === 0 ? { ...c, status: "draft" } : c)),
      decisions: r.decisions,
    });
    expect(parseSession(tampered, FIXTURE_BUNDLE).decisions).toEqual([]);
  });
});

describe("export generators", () => {
  it("writes an empty-cue VTT before approval and a labelled sidecar", () => {
    const s = initialReview(FIXTURE_BUNDLE);
    expect(vtt(s)).not.toMatch(/ship rocks/);
    const json = JSON.parse(sidecarJson(s));
    expect(json.label).toBe(BUNDLE_LABEL);
    expect(json.cues).toHaveLength(5);
  });

  it("includes only approved placed cues in the VTT", () => {
    const out = vtt(approveAll(initialReview(FIXTURE_BUNDLE), AT));
    expect(out).toMatch(/ship rocks/);
    expect(out).not.toMatch(/door opens onto an empty hall.*\n\n.*Candles/s);
    expect(out).not.toMatch(/Candles gutter/);
  });

  it("escapes quotes in the audit CSV", () => {
    const csv = auditCsv([
      {
        id: "d1",
        at: AT,
        actor: "a",
        action: "Reject cue",
        cueId: "c1",
        from: "draft",
        to: "rejected",
        note: 'He said "no"',
      },
    ]);
    expect(csv.split("\n")[1]).toContain('"He said ""no"""');
  });

  it("neutralises spreadsheet formulas in the audit CSV", () => {
    const row = {
      id: "d1",
      at: AT,
      actor: "a",
      action: "Reject cue",
      cueId: "c1",
      from: "draft",
      to: "rejected",
    };
    for (const note of ["=HYPERLINK(1)", "+1", "-1", "@SUM(A1)"]) {
      const cell = auditCsv([{ ...row, note }]).split("\n")[1] ?? "";
      expect(cell).toContain(`"'${note}"`);
    }
    expect(auditCsv([{ ...row, note: "plain" }])).toContain('"plain"');
  });
});

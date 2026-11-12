import { describe, expect, it } from "vitest";
import { measureHash, supersede, transition } from "../src/lifecycle";
import type { Cue, CueStatus, DecisionAction } from "../src/index";

const STATUSES: CueStatus[] = ["draft", "approved", "rejected", "extended"];
const ACTIONS: Array<DecisionAction> = ["approve", "reject", "edit", "extend", "restore"];
const HASH = measureHash("A door opens.", "Joanna", 1);

function cue(status: CueStatus, over: Partial<Cue> = {}): Cue {
  return {
    id: "c1",
    shotId: "s1",
    text: "A door opens.",
    anchor: 1000,
    duration: 1500,
    status,
    confidence: 0.9,
    measuredHash: HASH,
    ...over,
  };
}

const opts = {
  decisionId: "d1",
  at: "2026-01-01T00:00:00Z",
  currentMeasureHash: HASH,
  newText: "New text.",
};

// Allowed (from, action) -> to, from umbrella design section 5.
const ALLOWED: Record<string, CueStatus> = {
  "draft/edit": "draft",
  "draft/approve": "approved",
  "draft/reject": "rejected",
  "approved/edit": "draft",
  "approved/extend": "extended",
  "approved/reject": "rejected",
  "extended/approve": "approved",
  "extended/edit": "draft",
  "extended/reject": "rejected",
  "rejected/restore": "draft",
};

describe("cue lifecycle table (AC-LIFE-1, REQ-REV-003, REQ-REV-010)", () => {
  for (const from of STATUSES) {
    for (const action of ACTIONS) {
      const expected = ALLOWED[`${from}/${action}`];
      it(`human ${action} on ${from} ${expected ? `moves to ${expected}` : "is illegal"}`, () => {
        const input = cue(from);
        const snapshot = structuredClone(input);
        const r = transition(input, action, "human", opts);
        if (expected) {
          expect(r.ok).toBe(true);
          if (r.ok) {
            expect(r.value.cue.status).toBe(expected);
            expect(r.value.decision).toMatchObject({
              cueId: "c1",
              action,
              from,
              to: expected,
              actor: "human",
            });
          }
        } else {
          expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
        }
        expect(input).toEqual(snapshot);
      });
      it(`system ${action} on ${from} is illegal (REQ-REV-002)`, () => {
        const input = cue(from);
        const snapshot = structuredClone(input);
        const r = transition(input, action, "system", opts);
        expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
        expect(input).toEqual(snapshot);
      });
    }
  }
});

describe("edit (AC-LIFE-3, REQ-REV-004)", () => {
  it("returns an approved cue to draft with new text and keeps the old hash so the duration reads stale", () => {
    const r = transition(cue("approved"), "edit", "human", opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.cue.text).toBe("New text.");
    expect(r.value.cue.measuredHash).toBe(HASH);
    expect(measureHash("New text.", "Joanna", 1)).not.toBe(HASH);
    expect(r.value.decision.previousText).toBe("A door opens.");
  });

  it("rejects empty edit text as E_VALIDATION", () => {
    const r = transition(cue("draft"), "edit", "human", { ...opts, newText: "   " });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

describe("approve guard (REQ-REV-014)", () => {
  it("fails when the measured hash differs from the current hash", () => {
    const r = transition(cue("draft"), "approve", "human", {
      ...opts,
      currentMeasureHash: "other",
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
  });
  it("fails when the cue was never measured", () => {
    const c = cue("draft");
    delete c.measuredHash;
    expect(transition(c, "approve", "human", opts)).toMatchObject({ ok: false });
  });
  it("fails when no current hash is supplied", () => {
    const o = { decisionId: "d1", at: "t" };
    expect(transition(cue("draft"), "approve", "human", o)).toMatchObject({ ok: false });
  });
  it("fails on empty text", () => {
    const r = transition(cue("draft", { text: " " }), "approve", "human", opts);
    expect(r).toMatchObject({ ok: false });
  });
  it("does not apply the guard when reverting an extended cue", () => {
    const r = transition(cue("extended"), "approve", "human", { decisionId: "d", at: "t" });
    expect(r.ok).toBe(true);
  });
});

describe("reject note (REQ-AUD-001)", () => {
  it("stores the note on the decision", () => {
    const r = transition(cue("draft"), "reject", "human", { ...opts, note: "wrong shot" });
    expect(r.ok && r.value.decision.note).toBe("wrong shot");
  });
  it("rejects a note over 280 characters as E_VALIDATION", () => {
    const r = transition(cue("draft"), "reject", "human", { ...opts, note: "x".repeat(281) });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

describe("supersession (REQ-REV-015)", () => {
  const old = cue("approved", { id: "old" });
  const draft = cue("draft", { id: "new", replacesCueId: "old" });
  const o = { ...opts, supersededDecisionId: "d0" };

  it("approves the new cue and rejects the old one with two decisions, old first", () => {
    const r = supersede(draft, old, "human", o);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.cue.status).toBe("approved");
    expect(r.value.replaced.status).toBe("rejected");
    expect(r.value.decisions.map((d) => [d.cueId, d.action, d.to])).toEqual([
      ["old", "reject", "rejected"],
      ["new", "approve", "approved"],
    ]);
    expect(r.value.decisions[0]?.note).toContain("new");
    expect(r.value.decisions[0]?.actor).toBe(r.value.decisions[1]?.actor);
  });

  it("fails without changing anything when the new cue is not measured", () => {
    const r = supersede(draft, old, "human", { ...o, currentMeasureHash: "stale" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
  });

  it("fails when replacesCueId does not name the replaced cue", () => {
    const r = supersede({ ...draft, replacesCueId: "zzz" }, old, "human", o);
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("fails when the replaced cue is already rejected", () => {
    const r = supersede(draft, cue("rejected", { id: "old" }), "human", o);
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
  });

  it("is refused for the system actor", () => {
    expect(supersede(draft, old, "system", o)).toMatchObject({ ok: false });
  });
});

describe("measureHash", () => {
  it("is stable and changes with text, voice and rate", () => {
    expect(measureHash("a", "v", 1)).toBe(measureHash("a", "v", 1));
    expect(measureHash("a", "v", 1)).not.toBe(measureHash("b", "v", 1));
    expect(measureHash("a", "v", 1)).not.toBe(measureHash("a", "w", 1));
    expect(measureHash("a", "v", 1)).not.toBe(measureHash("a", "v", 1.25));
  });
  it("does not collide when fields are shifted", () => {
    expect(measureHash("a|b", "c", 1)).not.toBe(measureHash("a", "b|c", 1));
  });
});

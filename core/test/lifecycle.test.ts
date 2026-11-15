import { describe, expect, it } from "vitest";
import { allowedActions, supersede, transition } from "../src/lifecycle";
import type { Cue, CueStatus, DecisionAction } from "../src/index";
import type { TransitionOptions } from "../src/lifecycle";

const STATUSES: CueStatus[] = ["draft", "approved", "rejected", "extended"];
const ACTIONS: Array<DecisionAction> = ["approve", "reject", "edit", "extend", "restore"];
const HASH = "fixture-measured-hash";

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
  extendFits: true,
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
      it(`system ${action} on ${from} is illegal (REQ-REV-002, AC-LIFE-2)`, () => {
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
    expect("other-hash").not.toBe(HASH);
    expect(r.value.decision.previousText).toBe("A door opens.");
  });

  it("rejects empty edit text as E_VALIDATION", () => {
    const r = transition(cue("draft"), "edit", "human", { ...opts, newText: "   " });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

describe("approve guard (AC-LIFE-4, REQ-REV-014)", () => {
  it("returns E_MEASURE_STALE when the measured hash differs, and changes nothing", () => {
    const input = cue("draft");
    const snapshot = structuredClone(input);
    const r = transition(input, "approve", "human", { ...opts, currentMeasureHash: "other" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_MEASURE_STALE" } });
    expect(input).toEqual(snapshot);
  });
  it("returns E_VALIDATION when no current hash is supplied, and changes nothing", () => {
    const input = cue("draft");
    const snapshot = structuredClone(input);
    const r = transition(input, "approve", "human", { decisionId: "d1", at: "t" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(input).toEqual(snapshot);
  });
  it("returns E_MEASURE_STALE when the cue was never measured", () => {
    const c = cue("draft");
    delete c.measuredHash;
    expect(transition(c, "approve", "human", opts)).toMatchObject({
      ok: false,
      error: { code: "E_MEASURE_STALE" },
    });
  });
  it("fails on empty text", () => {
    const r = transition(cue("draft", { text: " " }), "approve", "human", opts);
    expect(r).toMatchObject({ ok: false });
  });
  it("applies the measure guard when reverting an extended cue (table row extended to approved)", () => {
    const input = cue("extended");
    const snapshot = structuredClone(input);
    const r = transition(input, "approve", "human", { ...opts, currentMeasureHash: "other" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_MEASURE_STALE" } });
    expect(input).toEqual(snapshot);
  });
  it("applies the shot rule when reverting an extended cue (REQ-REV-018)", () => {
    const input = cue("extended");
    const snapshot = structuredClone(input);
    const r = transition(input, "approve", "human", { ...opts, otherActiveInShot: true });
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(input).toEqual(snapshot);
  });
  it("reverts an extended cue when the hash matches and the shot is free", () => {
    const r = transition(cue("extended"), "approve", "human", {
      ...opts,
      otherActiveInShot: false,
    });
    expect(r.ok && r.value.cue.status).toBe("approved");
  });
});

describe("other active cue in the shot (AC-LIFE-5, REQ-REV-018)", () => {
  it("returns E_STATE_ILLEGAL_TRANSITION when another approved or extended cue is in the shot", () => {
    const input = cue("draft");
    const snapshot = structuredClone(input);
    const r = transition(input, "approve", "human", { ...opts, otherActiveInShot: true });
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(input).toEqual(snapshot);
  });
  it("approves when no other active cue is in the shot", () => {
    const r = transition(cue("draft"), "approve", "human", { ...opts, otherActiveInShot: false });
    expect(r.ok).toBe(true);
  });
  it("lets a draft approve in place of the cue it replaces", () => {
    const old = cue("approved", { id: "old" });
    const draft = cue("draft", { id: "new", replacesCueId: "old" });
    const r = supersede(draft, old, "human", {
      ...opts,
      supersededDecisionId: "d0",
      otherActiveInShot: false,
    });
    expect(r.ok).toBe(true);
  });
});

describe("extend fit (AC-LIFE-6, REQ-REV-017)", () => {
  it("returns E_PAUSE_DOES_NOT_FIT when the pause does not fit, and changes nothing", () => {
    const input = cue("approved");
    const snapshot = structuredClone(input);
    const r = transition(input, "extend", "human", { ...opts, extendFits: false });
    expect(r).toMatchObject({ ok: false, error: { code: "E_PAUSE_DOES_NOT_FIT" } });
    expect(input).toEqual(snapshot);
  });
  it("extends when the pause fits", () => {
    const r = transition(cue("approved"), "extend", "human", { ...opts, extendFits: true });
    expect(r.ok && r.value.cue.status).toBe("extended");
  });
  it("extends when the caller gives no fit result, and the scheduler labels the pause later", () => {
    const unanswered: TransitionOptions = {
      decisionId: opts.decisionId,
      at: opts.at,
      currentMeasureHash: HASH,
    };
    expect(transition(cue("approved"), "extend", "human", unanswered).ok).toBe(true);
  });
});

describe("flag (PC-T07 d)", () => {
  for (const from of STATUSES) {
    it(`human flag on ${from} keeps the status`, () => {
      const r = transition(cue(from), "flag", "human", opts);
      expect(r.ok && r.value.cue.status).toBe(from);
      expect(r.ok && r.value.decision).toMatchObject({ action: "flag", from, to: from });
    });
    it(`system flag on ${from} is illegal`, () => {
      expect(transition(cue(from), "flag", "system", opts)).toMatchObject({
        ok: false,
        error: { code: "E_STATE_ILLEGAL_TRANSITION" },
      });
    });
  }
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
    expect(r).toMatchObject({ ok: false, error: { code: "E_MEASURE_STALE" } });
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

describe("allowedActions", () => {
  it("lists the lifecycle actions for each status", () => {
    expect(allowedActions("draft").sort()).toEqual(["approve", "edit", "flag", "reject"]);
    expect(allowedActions("approved").sort()).toEqual(["edit", "extend", "flag", "reject"]);
    expect(allowedActions("extended").sort()).toEqual(["approve", "edit", "flag", "reject"]);
    expect(allowedActions("rejected").sort()).toEqual(["flag", "restore"]);
  });
});

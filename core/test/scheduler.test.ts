import { describe, expect, it } from "vitest";
import { DEFAULT_SCHEDULER_CONFIG } from "../src/config";
import type { SchedulerConfig } from "../src/config";
import type { Cue, CueStatus, ReadAloud, Shot } from "../src/index";
import { schedule } from "../src/scheduler";
import type { SchedulerInput } from "../src/scheduler";

const config = DEFAULT_SCHEDULER_CONFIG;
const shots: Shot[] = [
  { id: "s0", start: 0, end: 10000, keyframeKeys: [] },
  { id: "s1", start: 10000, end: 20000, keyframeKeys: [] },
];

function cue(
  id: string,
  shotId: string,
  anchor: number,
  duration: number,
  status: CueStatus = "approved",
): Cue {
  return { id, shotId, text: id, anchor, duration, status, confidence: 1 };
}

function input(over: Partial<SchedulerInput>): SchedulerInput {
  return { durationMs: 20000, speech: [], readAloud: [], shots, cues: [], config, ...over };
}

function run(i: SchedulerInput) {
  const r = schedule(i);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
}

describe("schedule", () => {
  it("accepts a draft cue with no measured duration (PC-T07 f)", () => {
    // A draft has no duration (REQ-DRF-005). design 3.1 makes Cue.duration optional; the type still requires it.
    const draft = {
      id: "d",
      shotId: "s0",
      text: "d",
      anchor: 100,
      status: "draft",
      confidence: 1,
    } as Cue;
    const r = schedule(input({ cues: [draft] }));
    expect(r.ok).toBe(true);
  });

  it("rejects an approved cue with no duration as E_VALIDATION", () => {
    // Approved with no duration: the core Cue type requires one, so this literal is cast.
    const approved = {
      id: "a",
      shotId: "s0",
      text: "a",
      anchor: 100,
      status: "approved",
      confidence: 1,
    } as Cue;
    expect(schedule(input({ cues: [approved] }))).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("places a cue at its anchor when the gap is open and respects the margin", () => {
    const s = run(input({ cues: [cue("a", "s0", 100, 1000)] }));
    // margin 250 at the clip start moves the cue from 100 to 250.
    expect(s.placed).toEqual([{ cueId: "a", start: 250, end: 1250 }]);
    expect(s.unplaced).toEqual([]);
  });

  it("shifts a cue past speech within tolerance", () => {
    const s = run(input({ speech: [{ start: 0, end: 3000 }], cues: [cue("a", "s0", 2000, 1000)] }));
    expect(s.placed).toEqual([{ cueId: "a", start: 3250, end: 4250 }]);
  });

  it("AC-SCH-2: a 3000 ms cue with only a 2000 ms gap is unplaced with reason no-gap", () => {
    const s = run(
      input({
        speech: [{ start: 2000, end: 20000 }],
        cues: [cue("a", "s0", 0, 3000)],
      }),
    );
    expect(s.placed).toEqual([]);
    expect(s.unplaced).toEqual(["a"]);
    expect(s.reasons).toEqual({ a: "no-gap" });
  });

  it("reports outside-tolerance when a gap exists only far from the anchor", () => {
    const s = run(
      input({
        speech: [{ start: 0, end: 12000 }],
        cues: [cue("a", "s0", 1000, 1000)],
      }),
    );
    expect(s.reasons).toEqual({ a: "outside-tolerance" });
  });

  it("reports order-conflict when an earlier cue pushes the cursor past tolerance", () => {
    const s = run(
      input({
        durationMs: 20000,
        cues: [cue("a", "s0", 0, 4000), cue("b", "s1", 10000, 1000)],
        shots: [
          { id: "s0", start: 0, end: 1000, keyframeKeys: [] },
          { id: "s1", start: 1000, end: 20000, keyframeKeys: [] },
        ],
        config: { ...config, toleranceMs: 500 },
      }),
    );
    // a occupies 250 to 4250. b anchors at 10000, so it is fine; use a tighter anchor instead.
    expect(s.unplaced).toEqual([]);
    const t = run(
      input({
        cues: [cue("a", "s0", 0, 4000), cue("b", "s1", 1000, 1000)],
        shots: [
          { id: "s0", start: 0, end: 1000, keyframeKeys: [] },
          { id: "s1", start: 1000, end: 20000, keyframeKeys: [] },
        ],
        config: { ...config, toleranceMs: 500 },
      }),
    );
    // Algorithm 2 (ADR 0014) keeps one cue. b starts at its anchor (no displacement), so it beats a
    // (displacement 250). a fits only if b is dropped, so a is labeled order-conflict.
    expect(t.placed.map((p) => p.cueId)).toEqual(["b"]);
    expect(t.unplaced).toEqual(["a"]);
    expect(t.reasons).toEqual({ a: "order-conflict" });
  });

  it("N-09: a title-card cue sits at its read-aloud block and is never unplaced", () => {
    const block: ReadAloud = {
      id: "t1",
      text: "Title",
      start: 5000,
      end: 9000,
      flagged: false,
      textNotRead: false,
    };
    const titleCue: Cue = {
      id: "t1",
      shotId: "s0",
      text: "Title",
      anchor: 0,
      duration: 4000,
      status: "approved",
      confidence: 1,
      source: "title-card",
    };
    const s = run(input({ readAloud: [block], cues: [titleCue] }));
    expect(s.placed).toEqual([{ cueId: "t1", start: 5000, end: 9000 }]);
    expect(s.unplaced).toEqual([]);
    expect(s.reasons).toEqual({});
  });

  it("rejects a read-aloud block covering dialogue (audit finding 1)", () => {
    // deriveGaps removes the block from the gaps, but the title-card branch places the cue at the
    // *whole* block, so a block over speech would still put a description on top of dialogue.
    const block: ReadAloud = {
      id: "t1",
      text: "Title",
      start: 5000,
      end: 9000,
      flagged: false,
      textNotRead: false,
    };
    const titleCue: Cue = {
      id: "t1",
      shotId: "s0",
      text: "Title",
      anchor: 0,
      duration: 4000,
      status: "approved",
      confidence: 1,
      source: "title-card",
    };
    for (const speech of [
      [{ start: 6000, end: 7000 }], // dialogue fully inside the card
      [{ start: 4000, end: 6000 }], // dialogue crossing the card's start
    ]) {
      expect(schedule(input({ speech, readAloud: [block], cues: [titleCue] }))).toMatchObject({
        ok: false,
        error: { code: "E_VALIDATION" },
      });
    }
  });

  it("rejects a title-card cue whose duration differs from its block length (audit finding 3)", () => {
    const block: ReadAloud = {
      id: "t1",
      text: "Title",
      start: 5000,
      end: 9000,
      flagged: false,
      textNotRead: false,
    };
    const titleCue: Cue = {
      id: "t1",
      shotId: "s0",
      text: "Title",
      anchor: 0,
      duration: 3500, // the block is 4000 ms long
      status: "approved",
      confidence: 1,
      source: "title-card",
    };
    expect(schedule(input({ readAloud: [block], cues: [titleCue] }))).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("rejects a partial or NaN config instead of unplacing every cue (audit finding 6)", () => {
    const good = cue("a", "s0", 100, 1000);
    const partial = {
      marginMs: config.marginMs,
      toleranceMs: config.toleranceMs,
      pauseMaxMs: config.pauseMaxMs,
    } as SchedulerConfig;
    const bad: SchedulerConfig[] = [
      { ...config, marginMs: Number.NaN },
      { ...config, toleranceMs: Number.NaN },
      { ...config, pauseMaxMs: Number.NaN },
      { ...config, pauseBudgetMs: Number.NaN },
      partial,
    ];
    for (const cfg of bad) {
      expect(schedule(input({ cues: [good], config: cfg }))).toMatchObject({
        ok: false,
        error: { code: "E_VALIDATION" },
      });
    }
    expect(run(input({ cues: [good] })).placed).toEqual([{ cueId: "a", start: 250, end: 1250 }]);
  });

  it("rejects a cue anchored outside its shot (audit finding 9)", () => {
    // s0 is [0, 10000) and s1 is [10000, 20000).
    for (const c of [cue("before", "s1", 9999, 500), cue("at-end", "s0", 10000, 500)]) {
      expect(schedule(input({ cues: [c] }))).toMatchObject({
        ok: false,
        error: { code: "E_VALIDATION" },
      });
    }
    expect(run(input({ cues: [cue("inside", "s0", 9999, 500)] })).placed).toHaveLength(1);
  });

  it("N-09: a title-card cue with no read-aloud block is E_VALIDATION", () => {
    const titleCue: Cue = {
      id: "t9",
      shotId: "s0",
      text: "Title",
      anchor: 0,
      duration: 4000,
      status: "approved",
      confidence: 1,
      source: "title-card",
    };
    expect(schedule(input({ cues: [titleCue] }))).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("rejects a cue anchored outside the clip (BUG-002)", () => {
    expect(schedule(input({ cues: [cue("a", "s0", 20001, 100)] }))).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("BUG-003: an extended title-card cue sits at its block, not as a pause", () => {
    const block: ReadAloud = {
      id: "t1",
      text: "Title",
      start: 5000,
      end: 9000,
      flagged: false,
      textNotRead: false,
    };
    const titleCue: Cue = {
      id: "t1",
      shotId: "s0",
      text: "Title",
      anchor: 0,
      duration: 4000,
      status: "extended",
      confidence: 1,
      source: "title-card",
    };
    const s = run(input({ readAloud: [block], cues: [titleCue] }));
    expect(s.placed).toEqual([{ cueId: "t1", start: 5000, end: 9000 }]);
    expect(s.pauses).toEqual([]);
    expect(s.unplaced).toEqual([]);
  });

  it("rejects overlapping read-aloud blocks (BUG-023)", () => {
    const readAloud: ReadAloud[] = [
      { id: "t1", text: "a", start: 1000, end: 5000, flagged: false, textNotRead: false },
      { id: "t2", text: "b", start: 4000, end: 8000, flagged: false, textNotRead: false },
    ];
    expect(schedule(input({ readAloud }))).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("AC-SCH-3: draft and rejected cues appear nowhere", () => {
    const s = run(
      input({ cues: [cue("d", "s0", 0, 500, "draft"), cue("r", "s1", 10000, 500, "rejected")] }),
    );
    expect(s).toEqual({ placed: [], unplaced: [], pauses: [], reasons: {} });
  });

  it("AC-SCH-1: output is identical for a permuted cue array", () => {
    const cues = [
      cue("a", "s0", 100, 1000),
      cue("b", "s1", 11000, 1000),
      cue("c", "s1", 11000, 500),
    ];
    const forward = run(input({ cues }));
    const reversed = run(input({ cues: [...cues].reverse() }));
    expect(reversed).toEqual(forward);
  });

  it("does not change its input", () => {
    const i = input({ cues: [cue("a", "s0", 100, 1000)] });
    const copy = structuredClone(i);
    run(i);
    expect(i).toEqual(copy);
  });

  it("AC-SCH-4: invalid input returns E_VALIDATION", () => {
    const bad: Array<Partial<SchedulerInput>> = [
      { speech: [{ start: -5, end: 10 }] },
      { speech: [{ start: 100, end: 100 }] },
      {
        speech: [
          { start: 3000, end: 4000 },
          { start: 0, end: 1000 },
        ],
      },
      { cues: [cue("a", "nope", 0, 100)] },
      { cues: [cue("a", "s0", 0, 100), cue("a", "s1", 0, 100)] },
      { cues: [cue("a", "s0", 0, 0)] },
      { cues: [cue("a", "s0", 1.5, 100)] },
      { config: { ...config, marginMs: -1 } },
      { durationMs: 0 },
    ];
    for (const b of bad) {
      expect(schedule(input(b))).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    }
  });

  it("AC-SCH-5: an extended cue becomes a pause outside speech, within max and budget", () => {
    const s = run(
      input({
        speech: [{ start: 1000, end: 5000 }],
        cues: [cue("a", "s0", 4000, 3000, "extended")],
      }),
    );
    expect(s.placed).toEqual([]);
    expect(s.pauses).toEqual([{ cueId: "a", at: 5000, duration: 3000 }]);
  });

  it("labels an extended cue over the pause max as pause-max and over the budget as pause-budget", () => {
    // 9000 ms is over the default pause maximum of 8000 ms (SA-024, N-14).
    const over = run(input({ cues: [cue("a", "s0", 0, 9000, "extended")] }));
    expect(over.reasons).toEqual({ a: "pause-max" });
    const budget = run(
      input({
        cues: [cue("a", "s0", 0, 6000, "extended"), cue("b", "s1", 10000, 6000, "extended")],
        config: { ...config, pauseBudgetMs: 10000 },
      }),
    );
    expect(budget.pauses.map((p) => p.cueId)).toEqual(["a"]);
    expect(budget.reasons).toEqual({ b: "pause-budget" });
  });

  it("keeps cues in shot order even when a later cue would fit earlier", () => {
    const s = run(
      input({
        cues: [cue("a", "s0", 9000, 1000), cue("b", "s1", 10000, 1000)],
        config: { ...config, toleranceMs: 4000 },
      }),
    );
    const starts = s.placed.map((p) => p.start);
    expect(starts).toEqual([...starts].sort((x, y) => x - y));
    expect(s.placed[0]?.cueId).toBe("a");
  });
});

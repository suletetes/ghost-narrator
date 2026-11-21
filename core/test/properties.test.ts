import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Cue, PlacedCue } from "../src/index";
import { deriveGaps } from "../src/gaps";
import { buildExport } from "../src/export";
import { schedule } from "../src/scheduler";
import { normalizeCueText, parseVtt, serializeVtt, validateVtt } from "../src/webvtt";
import type { SchedulerInput } from "../src/scheduler";
import { arbProblem } from "./arbitraries";

function cue(id: string, text: string): Cue {
  return { id, shotId: "s", text, anchor: 0, duration: 1, status: "approved", confidence: 1 };
}

// Design: .kiro/specs/projectionist-core/design.md section 5 (same table as the umbrella design section 7).
// A failing run is recorded under evidence/pbt/ with seed and shrunk case; the property is not weakened.

/**
 * Runs per property. `FC_NUM_RUNS` overrides the default of 1000. The gate command `npm run test:props`
 * sets 10000 for P1, P2 and P7. `FC_SEED` pins the fast-check seed so a run can be repeated.
 */
const RUNS = Number.parseInt(process.env.FC_NUM_RUNS ?? "1000", 10) || 1000;
if (process.env.FC_SEED) fc.configureGlobal({ seed: Number.parseInt(process.env.FC_SEED, 10) });

function must(input: SchedulerInput) {
  const r = schedule(input);
  if (!r.ok) throw new Error(`generator produced invalid input: ${r.error.message}`);
  return r.value;
}

const placedIds = (i: SchedulerInput) => new Set(must(i).placed.map((p) => p.cueId));

describe("scheduler properties", () => {
  // P1, REQ-SCH-002, REQ-PRD-004: no two scheduled blocks overlap. 10000 runs (gate G4).
  it("P1 no two scheduled blocks overlap", () => {
    fc.assert(
      fc.property(arbProblem, (p) => {
        const s = must(p);
        const blocks = [
          ...p.speech.map((b) => ({ start: b.start, end: b.end })),
          ...p.readAloud.map((b) => ({ start: b.start, end: b.end })),
          ...s.placed.map((b) => ({ start: b.start, end: b.end })),
          // BUG-001: pauses are scheduled blocks too and must be part of the overlap check.
          ...s.pauses.map((b) => ({ start: b.at, end: b.at + b.duration })),
        ].sort((a, b) => a.start - b.start || a.end - b.end);
        for (let i = 0; i + 1 < blocks.length; i++) {
          expect((blocks[i] as { end: number }).end).toBeLessThanOrEqual(
            (blocks[i + 1] as { start: number }).start,
          );
        }
      }),
      { numRuns: RUNS },
    );
  });

  // P2, REQ-SCH-003, REQ-SCH-005: each placed cue is inside a gap with the margin, near its anchor. 10000 runs (gate G4).
  it("P2 every standard cue lies fully inside a gap with the margin on both sides", () => {
    fc.assert(
      fc.property(arbProblem, (p) => {
        const s = must(p);
        const gaps = deriveGaps(p.durationMs, p.speech, p.readAloud);
        if (!gaps.ok) throw new Error("gaps");
        const m = p.config.marginMs;
        for (const placed of s.placed) {
          const cue = p.cues.find((c) => c.id === placed.cueId);
          expect(cue?.status).toBe("approved");
          expect(placed.end - placed.start).toBe(cue?.duration);
          expect(
            gaps.value.some((g) => g.start + m <= placed.start && placed.end <= g.end - m),
          ).toBe(true);
          expect(Math.abs(placed.start - (cue?.anchor ?? 0))).toBeLessThanOrEqual(
            p.config.toleranceMs,
          );
        }
      }),
      { numRuns: RUNS },
    );
  });

  // P3, REQ-SCH-004: cue order matches shot order. 1000 runs.
  it("P3 cue order matches shot order", () => {
    fc.assert(
      fc.property(arbProblem, (p) => {
        const s = must(p);
        const idx = new Map(p.shots.map((sh, i) => [sh.id, i]));
        const byShot = s.placed
          .map((pl) => ({
            shot: idx.get(p.cues.find((c) => c.id === pl.cueId)?.shotId ?? "") ?? -1,
            start: pl.start,
          }))
          .sort((a, b) => a.shot - b.shot);
        for (let i = 0; i + 1 < byShot.length; i++) {
          expect((byShot[i] as { start: number }).start).toBeLessThanOrEqual(
            (byShot[i + 1] as { start: number }).start,
          );
        }
      }),
      { numRuns: RUNS },
    );
  });

  // P4, REQ-SCH-011 (amended to the count property, ADR 0014): enlarging a gap never lowers the
  // number of placed cues. Algorithm 2 maximizes the count, and a larger gap only adds feasible
  // sets, so the count cannot fall. The placed *set* may change after a tie-break; the hand-written
  // case below records that accepted deviation. This is a normal passing property (audit finding 4).
  it("P4 enlarging a gap never lowers the number of placed cues", () => {
    fc.assert(
      fc.property(arbProblem, fc.nat(), fc.boolean(), (p, pick, useSpeech) => {
        const before = placedIds(p).size;
        const list = useSpeech ? p.speech : p.readAloud;
        fc.pre(list.length > 0);
        const removed = list.filter((_, i) => i !== pick % list.length);
        const q: SchedulerInput = useSpeech
          ? { ...p, speech: removed as typeof p.speech }
          : { ...p, readAloud: removed as typeof p.readAloud };
        expect(placedIds(q).size).toBeGreaterThanOrEqual(before);
      }),
      { numRuns: RUNS },
    );
  });

  // Hand-written regression case for the speech-span-removal scenario the old `it.fails` hid:
  // removing [900, 1900) swaps the single placed cue from `b` to `a` (the placed set changes), but
  // the count stays 1. It was found and run before being written here (ADR 0014, design item 8).
  it("P4 speech-span removal can change the placed set without lowering its size", () => {
    const base: SchedulerInput = {
      durationMs: 10000,
      speech: [{ start: 900, end: 1900 }],
      readAloud: [],
      shots: [{ id: "s0", start: 0, end: 10000, keyframeKeys: [] }],
      cues: [
        {
          id: "a",
          shotId: "s0",
          text: "a",
          anchor: 1000,
          duration: 2000,
          status: "approved",
          confidence: 1,
        },
        {
          id: "b",
          shotId: "s0",
          text: "b",
          anchor: 2400,
          duration: 500,
          status: "approved",
          confidence: 1,
        },
      ],
      config: { marginMs: 0, toleranceMs: 0, pauseMaxMs: 8000, pauseBudgetMs: 60000 },
    };
    const before = must(base);
    const after = must({ ...base, speech: [] });
    expect(before.placed.map((p) => p.cueId)).toEqual(["b"]);
    expect(after.placed.map((p) => p.cueId)).toEqual(["a"]);
    expect(after.placed.length).toBeGreaterThanOrEqual(before.placed.length);
  });

  // P5, REQ-SCH-006: scheduling twice, or with the cue array shuffled, gives the same result. 1000 runs.
  it("P5 scheduling is deterministic and ignores cue array order", () => {
    fc.assert(
      fc.property(arbProblem, fc.infiniteStream(fc.nat()), (p, rnd) => {
        const first = must(p);
        expect(must(p)).toEqual(first);
        const shuffled = [...p.cues];
        const it = rnd[Symbol.iterator]();
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = (it.next().value as number) % (i + 1);
          [shuffled[i], shuffled[j]] = [
            shuffled[j] as (typeof shuffled)[number],
            shuffled[i] as (typeof shuffled)[number],
          ];
        }
        expect(must({ ...p, cues: shuffled })).toEqual(first);
      }),
      { numRuns: RUNS },
    );
  });

  // P8, REQ-SCH-012: shortening a cue never makes a feasible schedule infeasible. 1000 runs.
  it("P8 shortening a cue keeps a feasible schedule feasible", () => {
    fc.assert(
      fc.property(
        arbProblem,
        fc.nat(),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (p, pick, f) => {
          fc.pre(must(p).unplaced.length === 0);
          fc.pre(p.cues.length > 0);
          const i = pick % p.cues.length;
          const old = p.cues[i] as (typeof p.cues)[number];
          const shorter = Math.max(1, Math.floor(old.duration * f));
          const cues = p.cues.map((c, k) => (k === i ? { ...c, duration: shorter } : c));
          expect(must({ ...p, cues }).unplaced).toEqual([]);
        },
      ),
      { numRuns: RUNS },
    );
  });

  // P6, REQ-SCH-008, REQ-SCH-009: pause total within budget, each within max, none inside speech or read-aloud. 1000 runs.
  // Pause placement is owned by PC-T06; this covers the minimal pause code in the gate slice (PC-T14).
  it("P6 pauses respect max, budget and blocks", () => {
    fc.assert(
      fc.property(arbProblem, (p) => {
        const s = must(p);
        const total = s.pauses.reduce((n, x) => n + x.duration, 0);
        expect(total).toBeLessThanOrEqual(p.config.pauseBudgetMs);
        const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) =>
          a.start < b.end && b.start < a.end;
        for (const x of s.pauses) {
          expect(x.duration).toBeLessThanOrEqual(p.config.pauseMaxMs);
          // BUG-001: check the whole window, not just its start, against blocks and placed cues.
          const window = { start: x.at, end: x.at + x.duration };
          expect([...p.speech, ...p.readAloud].some((b) => overlaps(window, b))).toBe(false);
          expect(s.placed.some((b) => overlaps(window, b))).toBe(false);
          expect(
            s.pauses.some(
              (o) => o !== x && overlaps(window, { start: o.at, end: o.at + o.duration }),
            ),
          ).toBe(false);
        }
      }),
      { numRuns: RUNS },
    );
  });

  // P9 schedule part, REQ-SCH-010: draft and rejected cues never appear in the schedule. 1000 runs.
  // The export part (WebVTT text, sidecar) is P10 below.
  it("P9 draft and rejected cues never appear in the schedule", () => {
    fc.assert(
      fc.property(arbProblem, (p) => {
        const s = must(p);
        const ids = new Set(
          p.cues.filter((c) => c.status === "draft" || c.status === "rejected").map((c) => c.id),
        );
        const seen = [
          ...s.placed.map((x) => x.cueId),
          ...s.unplaced,
          ...s.pauses.map((x) => x.cueId),
          ...Object.keys(s.reasons),
        ];
        for (const id of seen) expect(ids.has(id)).toBe(false);
      }),
      { numRuns: RUNS },
    );
  });

  // Gate G4: every approved cue is placed, unplaced with a reason, or in a labeled pause.
  it("every active cue is placed, unplaced with a reason, or in a pause", () => {
    fc.assert(
      fc.property(arbProblem, (p) => {
        const s = must(p);
        const where = [
          ...s.placed.map((x) => x.cueId),
          ...s.unplaced,
          ...s.pauses.map((x) => x.cueId),
        ];
        const active = p.cues
          .filter((c) => c.status === "approved" || c.status === "extended")
          .map((c) => c.id);
        expect([...where].sort()).toEqual([...active].sort());
        for (const id of s.unplaced) expect(s.reasons[id]).toBeDefined();
      }),
      { numRuns: RUNS },
    );
  });
});

// P10, REQ-EXP-001, REQ-EXP-003, REQ-REV-007: the export holds exactly the approved and extended cues.
// Each block of the VTT text is read by its first line: NOTE blocks name the cue, timed blocks start with the id.
describe("export properties", () => {
  function blockIds(vtt: string): { timed: string[]; notes: string[] } {
    const timed: string[] = [];
    const notes: string[] = [];
    for (const block of vtt.split("\n\n").slice(1)) {
      const lines = block.split("\n");
      const head = lines[0] ?? "";
      const note = /^NOTE cueId (\S+): pause /.exec(head);
      if (note) notes.push(note[1] as string);
      else if (block.includes(" --> ")) timed.push(head);
    }
    return { timed, notes };
  }

  it("P10 exports contain exactly the approved and extended cues (REQ-EXP-001, REQ-EXP-003, REQ-REV-007)", () => {
    fc.assert(
      fc.property(arbProblem, (p) => {
        const s = must(p);
        const active = p.cues.filter((c) => c.status === "approved" || c.status === "extended");
        const built = buildExport({ ...p, schedule: s });
        if (active.length === 0) {
          expect(built).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
          return;
        }
        if (s.unplaced.length > 0) {
          expect(built).toMatchObject({ ok: false, error: { code: "E_EXPORT_BLOCKED" } });
          return;
        }
        expect(built.ok).toBe(true);
        if (!built.ok) return;
        const { timed, notes } = blockIds(built.value.vtt);
        const approved = active
          .filter((c) => c.status === "approved")
          .map((c) => c.id)
          .sort();
        const extended = active
          .filter((c) => c.status === "extended")
          .map((c) => c.id)
          .sort();
        expect([...timed].sort()).toEqual(approved);
        expect([...notes].sort()).toEqual(extended);
        expect(built.value.sidecar.pauses.map((x) => x.cueId).sort()).toEqual(extended);
        const excluded = new Set(
          p.cues.filter((c) => c.status === "draft" || c.status === "rejected").map((c) => c.id),
        );
        for (const id of [...timed, ...notes]) expect(excluded.has(id)).toBe(false);
      }),
      { numRuns: RUNS },
    );
  });
});

describe("P7 round trip", () => {
  it("P7 WebVTT serialize then parse round-trips to millisecond precision", () => {
    const arbText = fc
      .array(
        fc.oneof(
          fc.string({ unit: "grapheme" }),
          fc.constantFrom("&", "<", ">", "-->", "&amp;", "&lt;", "\n", "\r\n", "  ", "\n\n"),
        ),
        { minLength: 1, maxLength: 8 },
      )
      .map((parts) => parts.join(""))
      .filter((t) => normalizeCueText(t) !== "");
    const arbPlaced = fc.array(
      fc.record({
        gap: fc.integer({ min: 0, max: 5_000_000 }),
        len: fc.integer({ min: 1, max: 20_000 }),
        text: arbText,
      }),
      { maxLength: 12 },
    );
    fc.assert(
      fc.property(arbPlaced, (rows) => {
        let t = 0;
        const cues: Cue[] = [];
        const placed: PlacedCue[] = [];
        rows.forEach((r, i) => {
          const start = t + r.gap;
          placed.push({ cueId: `c${i}`, start, end: start + r.len });
          cues.push(cue(`c${i}`, r.text));
          t = start + r.len;
        });
        const parsed = parseVtt(serializeVtt(placed, [], cues));
        expect(parsed.ok).toBe(true);
        if (!parsed.ok) return;
        expect(parsed.value.map((c) => [c.start, c.end, c.text])).toEqual(
          placed.map((p, i) => [p.start, p.end, normalizeCueText((cues[i] as Cue).text)]),
        );
        expect(validateVtt(serializeVtt(placed, [], cues)).ok).toBe(true);
      }),
      { numRuns: RUNS },
    );
  });
});

// N-18: the P1 to P10 table must match in ghost-narrator design section 7 and projectionist-core design
// section 5. The only allowed difference is the cross reference in the P10 row, which names the document.
const here = dirname(fileURLToPath(import.meta.url));
function propertyRows(file: string, heading: string): string[] {
  const text = readFileSync(resolve(here, file), "utf8");
  const start = text.indexOf(heading);
  const end = text.indexOf("\n## ", start + heading.length);
  return text
    .slice(start, end === -1 ? undefined : end)
    .split("\n")
    .filter((line) => line.startsWith("| P"))
    .map((line) => line.replace("projectionist-core design section 6", "section 6"));
}

describe("P1 to P10 table is the same in both design copies (N-18)", () => {
  const umbrella = propertyRows(
    "../../.kiro/specs/ghost-narrator/design.md",
    "## 7. Ten properties",
  );
  const core = propertyRows(
    "../../.kiro/specs/projectionist-core/design.md",
    "## 5. The ten properties",
  );

  it("has ten rows, P1 to P10, in order", () => {
    expect(umbrella.map((r) => r.split("|")[1]?.trim())).toEqual(
      Array.from({ length: 10 }, (_, i) => `P${i + 1}`),
    );
  });

  it("has the same text in both copies", () => {
    expect(core).toEqual(umbrella);
  });
});

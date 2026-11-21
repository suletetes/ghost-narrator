import { describe, expect, it } from "vitest";
import { DEFAULT_SCHEDULER_CONFIG } from "../src/config";
import { buildExport } from "../src/export";
import type { Cue, CueStatus, Schedule, Shot } from "../src/index";
import { schedule } from "../src/scheduler";
import type { SchedulerInput } from "../src/scheduler";

// AC-EXP-1, AC-EXP-2, AC-EXP-3, AC-VTT-4, REQ-EXP-001, REQ-EXP-003, REQ-EXP-004, REQ-EXP-005.

const shots: Shot[] = [{ id: "s0", start: 0, end: 20000, keyframeKeys: [] }];

function cue(id: string, anchor: number, duration: number, status: CueStatus): Cue {
  return { id, shotId: "s0", text: `Text ${id}`, anchor, duration, status, confidence: 1 };
}

function problem(cues: Cue[]): SchedulerInput {
  return {
    durationMs: 20000,
    speech: [],
    readAloud: [],
    shots,
    cues,
    config: DEFAULT_SCHEDULER_CONFIG,
  };
}

function exported(cues: Cue[]) {
  const input = problem(cues);
  const s = schedule(input);
  if (!s.ok) throw new Error(s.error.message);
  return buildExport({ ...input, schedule: s.value });
}

describe("buildExport (AC-EXP-2, AC-VTT-4)", () => {
  it("writes approved cues as timed blocks and extended cues as NOTE blocks with the sidecar", () => {
    const r = exported([cue("a", 1000, 1000, "approved"), cue("p", 8000, 1500, "extended")]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.vtt).toContain("a\n00:00:01.000 --> 00:00:02.000\nText a\n");
    expect(r.value.vtt).toContain("NOTE cueId p: pause 8000 ms, duration 1500 ms\nText p\n");
    expect(r.value.sidecar).toEqual({
      schemaVersion: 1,
      pauses: [{ cueId: "p", atMs: 8000, durationMs: 1500 }],
    });
  });

  it("never writes a draft or rejected cue", () => {
    const r = exported([
      cue("a", 1000, 1000, "approved"),
      cue("d", 5000, 500, "draft"),
      cue("x", 9000, 500, "rejected"),
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.vtt).not.toContain("Text d");
    expect(r.value.vtt).not.toContain("Text x");
    expect(JSON.stringify(r.value.sidecar)).not.toMatch(/"d"|"x"/);
  });
});

describe("buildExport refusals", () => {
  it("returns E_EXPORT_BLOCKED and lists the unplaced cue ids (AC-EXP-1)", () => {
    // In a 6000 ms clip, two 3000 ms cues cannot both fit with the 250 ms margin, so one is unplaced.
    const input: SchedulerInput = {
      ...problem([cue("a", 0, 3000, "approved"), cue("b", 0, 3000, "approved")]),
      durationMs: 6000,
      shots: [{ id: "s0", start: 0, end: 6000, keyframeKeys: [] }],
    };
    const s = schedule(input);
    if (!s.ok) throw new Error(s.error.message);
    const unplacedId = s.value.unplaced[0] as string;
    expect(unplacedId).toBeDefined();
    const r = buildExport({ ...input, schedule: s.value });
    expect(r).toMatchObject({ ok: false, error: { code: "E_EXPORT_BLOCKED" } });
    if (r.ok) return;
    expect(r.error.message).toContain(unplacedId);
  });

  it("returns E_VALIDATION and writes nothing when no approved or extended cue exists (AC-EXP-3)", () => {
    const r = exported([cue("d", 1000, 1000, "draft"), cue("x", 2000, 1000, "rejected")]);
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("ignores placed and paused ids that are not approved or extended (audit finding 5)", () => {
    const input = problem([
      cue("a", 1000, 1000, "approved"),
      cue("d", 5000, 500, "draft"),
      cue("x", 9000, 500, "rejected"),
    ]);
    const schedule: Schedule = {
      placed: [
        { cueId: "a", start: 1000, end: 2000 },
        { cueId: "d", start: 5000, end: 5500 },
      ],
      pauses: [{ cueId: "x", at: 9000, duration: 500 }],
      unplaced: [],
      reasons: {},
    };
    const r = buildExport({ ...input, schedule });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.vtt).not.toContain("Text d");
    expect(r.value.vtt).not.toContain("Text x");
    expect(r.value.sidecar.pauses).toEqual([]);
  });
});

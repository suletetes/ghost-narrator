import { describe, expect, it } from "vitest";
import { DEFAULT_SCHEDULER_CONFIG, err, ok } from "../src/index";
import type { Cue, Decision, Project, Schedule } from "../src/index";

describe("contracts", () => {
  it("uses the documented scheduler defaults", () => {
    expect(DEFAULT_SCHEDULER_CONFIG).toEqual({
      marginMs: 250,
      toleranceMs: 2000,
      pauseMaxMs: 8000,
      pauseBudgetMs: 60000,
    });
  });

  it("builds typed results", () => {
    expect(ok(3)).toEqual({ ok: true, value: 3 });
    expect(err("E_VALIDATION", "bad")).toEqual({
      ok: false,
      error: { code: "E_VALIDATION", message: "bad" },
    });
  });

  it("carries frame rate, cast, owner and voice fields on a project", () => {
    const p: Project = {
      id: "p",
      title: "t",
      videoKey: "k",
      durationMs: 1000,
      state: "created",
      createdAt: "2026-01-01T00:00:00Z",
      ownerSessionId: "s",
      frameRateNumerator: 30000,
      frameRateDenominator: 1001,
      frameRateVariable: false,
      voiceId: "Joanna",
      speakingRate: 1,
      cast: ["Anna"],
    };
    expect(p.frameRateNumerator).toBe(30000);
  });

  it("carries measurement, supersession and audit fields", () => {
    const cue: Cue = {
      id: "c2",
      shotId: "s1",
      text: "x",
      anchor: 0,
      duration: 500,
      status: "draft",
      confidence: 1,
      source: "shot",
      measuredHash: "abc",
      replacesCueId: "c1",
    };
    const d: Decision = {
      id: "d",
      cueId: "c2",
      action: "restore",
      actor: "describer:ab12cd",
      at: "2026-01-01T00:00:00Z",
      from: "rejected",
      to: "draft",
      note: "n",
      idempotencyKey: "k-1",
    };
    const s: Schedule = { placed: [], unplaced: [], pauses: [], reasons: {} };
    expect([cue.replacesCueId, d.to, d.idempotencyKey, s.unplaced.length]).toEqual([
      "c1",
      "draft",
      "k-1",
      0,
    ]);
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import { handler, MIX_MAX_CUES, parseServiceEvent } from "../src/lambda";

// The synchronous events from the Booth. Every field is checked before any AWS call.

const PID = "0123456789abcdef0123456789abcdef";
const HASH = "d".repeat(64);
const CUE = {
  cueId: "c1",
  startMs: 2000,
  endMs: 2900,
  audioKey: `audio/${PID}/c1/${HASH}.mp3`,
};

describe("mix event (REQ-EXP-006)", () => {
  it("accepts approved cue windows with the exact audio key form", () => {
    const r = parseServiceEvent({ kind: "mix", projectId: PID, cues: [CUE] });
    expect(r).toEqual({ ok: true, value: { kind: "mix", plan: { projectId: PID, cues: [CUE] } } });
  });

  it("refuses an empty list and a list over the limit", () => {
    expect(parseServiceEvent({ kind: "mix", projectId: PID, cues: [] })).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
    const many = Array.from({ length: MIX_MAX_CUES + 1 }, () => CUE);
    expect(parseServiceEvent({ kind: "mix", projectId: PID, cues: many })).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("refuses a window whose end is not after its start, or that is not whole milliseconds", () => {
    for (const bad of [
      { startMs: 900, endMs: 900 },
      { startMs: 2000, endMs: 1000 },
      { startMs: 1.5, endMs: 900 },
      { startMs: -1, endMs: 900 },
    ]) {
      expect(
        parseServiceEvent({ kind: "mix", projectId: PID, cues: [{ ...CUE, ...bad }] }),
      ).toMatchObject({
        ok: false,
        error: { code: "E_VALIDATION" },
      });
    }
  });

  it("refuses an audio key that does not belong to the cue or the project", () => {
    for (const audioKey of [
      `audio/${PID}/other/${HASH}.mp3`,
      `audio/ffffffffffffffffffffffffffffffff/c1/${HASH}.mp3`,
      `audio/${PID}/c1/${HASH}.mp3/../../x`,
      `audio/${PID}/c1/not-a-hash.mp3`,
    ]) {
      expect(
        parseServiceEvent({ kind: "mix", projectId: PID, cues: [{ ...CUE, audioKey }] }),
      ).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    }
  });

  it("refuses a cue id with path characters", () => {
    expect(
      parseServiceEvent({ kind: "mix", projectId: PID, cues: [{ ...CUE, cueId: "../c1" }] }),
    ).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

describe("shorten event (REQ-CRT-003)", () => {
  it("accepts a project id and a cue id", () => {
    expect(parseServiceEvent({ kind: "shorten", projectId: PID, cueId: "c1" })).toEqual({
      ok: true,
      value: { kind: "shorten", shorten: { kind: "shorten", projectId: PID, cueId: "c1" } },
    });
  });

  it("refuses a bad project id or cue id", () => {
    expect(parseServiceEvent({ kind: "shorten", projectId: "x", cueId: "c1" })).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
    expect(parseServiceEvent({ kind: "shorten", projectId: PID, cueId: "c 1" })).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });
});

describe("unknown events", () => {
  it("refuses a non-object and an unknown kind", () => {
    expect(parseServiceEvent("mix")).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(parseServiceEvent({ kind: "delete", projectId: PID })).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("returns a refusal from the handler for a bad mix without any AWS call", async () => {
    const reply = await handler({ kind: "mix", projectId: "bad", cues: [] });
    expect(reply).toEqual({
      ok: false,
      error: { code: "E_VALIDATION", message: "The project id is not valid." },
    });
  });
});

import { describe, expect, it } from "vitest";
import { FIXTURE_BUNDLE } from "./fixture-bundle";
import {
  checkSampleTiming,
  removeSpeech,
  sampleGaps,
  shiftSpeechEnd,
  shiftSpeechStart,
} from "./sample-timing";

const SPEECH = FIXTURE_BUNDLE.speech;

describe("sample gaps (AC-DEMO-2)", () => {
  it("lists the gaps between speech with the span each one leads into", () => {
    const gaps = sampleGaps(FIXTURE_BUNDLE.durationMs, SPEECH);
    expect(gaps).toEqual({
      ok: true,
      value: [
        { start: 0, end: 5000, nextSpan: 0 },
        { start: 9000, end: 22000, nextSpan: 1 },
        { start: 30000, end: 44000, nextSpan: 2 },
        { start: 52000, end: 60000, nextSpan: null },
      ],
    });
  });

  it("gives one gap with no next span when there is no speech", () => {
    const gaps = sampleGaps(FIXTURE_BUNDLE.durationMs, []);
    expect(gaps).toEqual({
      ok: true,
      value: [{ start: 0, end: 60000, nextSpan: null }],
    });
  });
});

describe("sample speech edits (AC-DEMO-3)", () => {
  it("removes one span and keeps the others in order", () => {
    expect(removeSpeech(SPEECH, 1)).toEqual([SPEECH[0], SPEECH[2]]);
  });

  it("moves only the end of the chosen span", () => {
    expect(shiftSpeechEnd(SPEECH, 0, 1000)[0]).toEqual({ start: 5000, end: 10000 });
    expect(shiftSpeechEnd(SPEECH, 0, 1000)[1]).toBe(SPEECH[1]);
  });

  it("moves only the start of the chosen span (used for gap edits, AC-DEMO-2)", () => {
    expect(shiftSpeechStart(SPEECH, 1, -1000)[1]).toEqual({ start: 21000, end: 30000 });
  });

  it("does not change the input speech list", () => {
    const copy = JSON.stringify(SPEECH);
    removeSpeech(SPEECH, 0);
    shiftSpeechEnd(SPEECH, 0, 1000);
    shiftSpeechStart(SPEECH, 0, 1000);
    expect(JSON.stringify(SPEECH)).toBe(copy);
  });
});

describe("sample timing check with core schedule() (AC-DEMO-2, AC-DEMO-3)", () => {
  it("accepts a valid change and returns the new speech", () => {
    const next = shiftSpeechStart(SPEECH, 1, -1000);
    expect(checkSampleTiming(FIXTURE_BUNDLE, next)).toEqual({ ok: true, value: next });
  });

  it("refuses a span that ends before it starts, with core's message", () => {
    const next = shiftSpeechEnd(SPEECH, 0, -4000);
    expect(checkSampleTiming(FIXTURE_BUNDLE, next)).toEqual({
      ok: false,
      error: {
        code: "E_VALIDATION",
        message: "Speech span 0 is not a valid interval inside the clip.",
      },
    });
  });

  it("refuses a span that overlaps the one before it", () => {
    const next = shiftSpeechStart(SPEECH, 1, -20000);
    const result = checkSampleTiming(FIXTURE_BUNDLE, next);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.error.message).toBe("Speech span 1 is unsorted or overlaps the one before.");
  });
});

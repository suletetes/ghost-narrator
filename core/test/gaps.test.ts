import { describe, expect, it } from "vitest";
import { deriveGaps } from "../src/gaps";
import { complement, mergeIntervals, overlaps } from "../src/intervals";

describe("deriveGaps", () => {
  it("AC-GAP-1: speech and a read-aloud block leave two gaps", () => {
    const r = deriveGaps(
      5000,
      [{ start: 1000, end: 2000 }],
      [{ id: "r", text: "t", start: 2000, end: 3000, flagged: false, textNotRead: false }],
    );
    expect(r).toEqual({
      ok: true,
      value: [
        { start: 0, end: 1000, kind: "silence" },
        { start: 3000, end: 5000, kind: "silence" },
      ],
    });
  });

  it("AC-GAP-2: a clip with no audio and no read-aloud is one gap", () => {
    expect(deriveGaps(5000, [], [])).toEqual({
      ok: true,
      value: [{ start: 0, end: 5000, kind: "no-speech" }],
    });
  });

  it("returns E_VALIDATION for unsorted speech, fractional times and spans past the clip", () => {
    const unsorted = [
      { start: 2000, end: 3000 },
      { start: 0, end: 1000 },
    ];
    expect(deriveGaps(5000, unsorted, [])).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
    expect(deriveGaps(5000, [{ start: 0.5, end: 10 }], [])).toMatchObject({ ok: false });
    expect(deriveGaps(5000, [{ start: 4000, end: 6000 }], [])).toMatchObject({ ok: false });
    expect(deriveGaps(5000, [{ start: 10, end: 10 }], [])).toMatchObject({ ok: false });
    expect(deriveGaps(5000, [{ start: -1, end: 10 }], [])).toMatchObject({ ok: false });
  });

  it("rejects a read-aloud block that overlaps speech (audit finding 1)", () => {
    const block = {
      id: "r",
      text: "t",
      start: 1000,
      end: 3000,
      flagged: false,
      textNotRead: false,
    };
    expect(deriveGaps(5000, [{ start: 2000, end: 2500 }], [block])).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("rejects duplicate read-aloud ids (audit finding 7)", () => {
    const blocks = [
      { id: "r", text: "a", start: 0, end: 1000, flagged: false, textNotRead: false },
      { id: "r", text: "b", start: 2000, end: 3000, flagged: false, textNotRead: false },
    ];
    expect(deriveGaps(5000, [], blocks)).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("allows touching speech spans", () => {
    const r = deriveGaps(
      5000,
      [
        { start: 0, end: 1000 },
        { start: 1000, end: 2000 },
      ],
      [],
    );
    expect(r).toMatchObject({ ok: true, value: [{ start: 2000, end: 5000 }] });
  });
});

describe("intervals", () => {
  it("touching intervals do not overlap", () => {
    expect(overlaps({ start: 0, end: 10 }, { start: 10, end: 20 })).toBe(false);
    expect(overlaps({ start: 0, end: 11 }, { start: 10, end: 20 })).toBe(true);
  });
  it("merges overlapping and touching intervals without changing the input", () => {
    const input = [
      { start: 5, end: 8 },
      { start: 0, end: 5 },
      { start: 7, end: 9 },
    ];
    expect(mergeIntervals(input)).toEqual([{ start: 0, end: 9 }]);
    expect(input[0]).toEqual({ start: 5, end: 8 });
  });
  it("complement of nothing is the whole clip", () => {
    expect(complement(100, [])).toEqual([{ start: 0, end: 100 }]);
  });
});

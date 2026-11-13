import { describe, expect, it } from "vitest";
import {
  applySpeechCorrections,
  type IdentifiedSpeechSpan,
  type SpeechCorrectionInput,
} from "../src/speech";

// REQ-SPC-005 (correct the speech map), REQ-AUD-006 (audit each correction), PC-T12.
// D-006 (VAD comparison) stays "Decision pending" and is not tested here.

const DURATION = 10_000;
const ACTOR = "describer:ab12cd";
const AT = "2026-11-13T10:00:00.000Z";

const SPANS: IdentifiedSpeechSpan[] = [
  { id: "s1", start: 1000, end: 2000 },
  { id: "s2", start: 4000, end: 6000 },
];

function change(partial: Partial<SpeechCorrectionInput> & Pick<SpeechCorrectionInput, "op">) {
  return { id: "c1", spanId: "s1", actor: ACTOR, at: AT, ...partial } as SpeechCorrectionInput;
}

describe("applySpeechCorrections (REQ-SPC-005)", () => {
  it("adds a span in a free gap and records before as null (REQ-AUD-006)", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "add", id: "c-add", spanId: "s3", span: { start: 7000, end: 7500 } })],
      DURATION,
    );
    expect(r).toEqual({
      ok: true,
      value: {
        spans: [...SPANS, { id: "s3", start: 7000, end: 7500 }],
        records: [
          {
            id: "c-add",
            spanId: "s3",
            before: null,
            after: { start: 7000, end: 7500 },
            actor: ACTOR,
            at: AT,
          },
        ],
      },
    });
  });

  it("removes a span and records its previous times with after as null", () => {
    const r = applySpeechCorrections(SPANS, [change({ op: "remove", spanId: "s2" })], DURATION);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.spans).toEqual([{ id: "s1", start: 1000, end: 2000 }]);
    expect(r.value.records[0]).toMatchObject({
      spanId: "s2",
      before: { start: 4000, end: 6000 },
      after: null,
    });
  });

  it("resizes a span and records both the before and the after times", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "resize", spanId: "s1", span: { start: 900, end: 2500 } })],
      DURATION,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.spans[0]).toEqual({ id: "s1", start: 900, end: 2500 });
    expect(r.value.records[0]).toMatchObject({
      before: { start: 1000, end: 2000 },
      after: { start: 900, end: 2500 },
    });
  });

  it("applies several changes in order and writes one record for each", () => {
    const r = applySpeechCorrections(
      SPANS,
      [
        change({ id: "c1", op: "remove", spanId: "s1" }),
        change({ id: "c2", op: "add", spanId: "s9", span: { start: 1000, end: 1500 } }),
      ],
      DURATION,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.records.map((x) => x.id)).toEqual(["c1", "c2"]);
    expect(r.value.spans.map((s) => s.id)).toEqual(["s9", "s2"]);
  });

  it("keeps the output sorted by start", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "add", id: "c", spanId: "s0", span: { start: 0, end: 500 } })],
      DURATION,
    );
    expect(r.ok && r.value.spans.map((s) => s.start)).toEqual([0, 1000, 4000]);
  });

  it("allows spans that touch but do not overlap", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "resize", spanId: "s1", span: { start: 1000, end: 4000 } })],
      DURATION,
    );
    expect(r.ok).toBe(true);
  });

  it("does not change the input array or its spans", () => {
    const before = JSON.stringify(SPANS);
    applySpeechCorrections(SPANS, [change({ op: "remove", spanId: "s1" })], DURATION);
    expect(JSON.stringify(SPANS)).toBe(before);
  });
});

describe("applySpeechCorrections validation (integer ms, sorted, non-overlapping, inside the clip)", () => {
  it("rejects a change with a non-integer time", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "add", id: "c", spanId: "s3", span: { start: 7000.5, end: 7500 } })],
      DURATION,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("rejects a span that ends after the clip", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "add", id: "c", spanId: "s3", span: { start: 9000, end: 10_001 } })],
      DURATION,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("rejects a span with start equal to or after its end", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "add", id: "c", spanId: "s3", span: { start: 3000, end: 3000 } })],
      DURATION,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("rejects an add or resize that overlaps another span", () => {
    const add = applySpeechCorrections(
      SPANS,
      [change({ op: "add", id: "c", spanId: "s3", span: { start: 1500, end: 2500 } })],
      DURATION,
    );
    const resize = applySpeechCorrections(
      SPANS,
      [change({ op: "resize", spanId: "s1", span: { start: 1000, end: 4500 } })],
      DURATION,
    );
    expect(add).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(resize).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("rejects an input map that is not sorted or has overlapping spans", () => {
    const unsorted = applySpeechCorrections(
      [SPANS[1] as IdentifiedSpeechSpan, SPANS[0] as IdentifiedSpeechSpan],
      [],
      DURATION,
    );
    const overlapping = applySpeechCorrections(
      [
        { id: "a", start: 0, end: 3000 },
        { id: "b", start: 2000, end: 4000 },
      ],
      [],
      DURATION,
    );
    expect(unsorted).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(overlapping).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("rejects duplicate span ids in the input map", () => {
    const r = applySpeechCorrections(
      [
        { id: "a", start: 0, end: 1000 },
        { id: "a", start: 2000, end: 3000 },
      ],
      [],
      DURATION,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("returns E_NOT_FOUND when a remove or resize names an unknown span", () => {
    const remove = applySpeechCorrections(
      SPANS,
      [change({ op: "remove", spanId: "nope" })],
      DURATION,
    );
    const resize = applySpeechCorrections(
      SPANS,
      [change({ op: "resize", spanId: "nope", span: { start: 0, end: 100 } })],
      DURATION,
    );
    expect(remove).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
    expect(resize).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
  });

  it("rejects an add whose id already exists, and an add or resize without a span", () => {
    const duplicate = applySpeechCorrections(
      SPANS,
      [change({ op: "add", spanId: "s1", span: { start: 7000, end: 7500 } })],
      DURATION,
    );
    const noSpan = applySpeechCorrections(SPANS, [change({ op: "add", spanId: "s3" })], DURATION);
    const resizeNoSpan = applySpeechCorrections(
      SPANS,
      [change({ op: "resize", spanId: "s1" })],
      DURATION,
    );
    expect(duplicate).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(noSpan).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(resizeNoSpan).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("requires an actor, an audit id and a time on every change", () => {
    const r = applySpeechCorrections(
      SPANS,
      [change({ op: "remove", spanId: "s1", actor: "" })],
      DURATION,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("returns no partial result when a later change fails", () => {
    const r = applySpeechCorrections(
      SPANS,
      [
        change({ id: "c1", op: "remove", spanId: "s1" }),
        change({ id: "c2", op: "remove", spanId: "missing" }),
      ],
      DURATION,
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
    expect(r.ok).toBe(false);
  });
});

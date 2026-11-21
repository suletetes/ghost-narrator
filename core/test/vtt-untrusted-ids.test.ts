import { describe, expect, it } from "vitest";
import type { Cue } from "../src/index";
import { parseVtt, serializeVtt, validateVtt } from "../src/webvtt";

function cue(id: string, text: string): Cue {
  return { id, shotId: "s", text, anchor: 0, duration: 1, status: "approved", confidence: 1 };
}

describe("untrusted cue ids (audit findings 2 and 8)", () => {
  it("does not let a newline in a cueId inject lines into a NOTE header (audit finding 2)", () => {
    const id = "evil\n00:00:01.000 --> 00:00:02.000";
    const out = serializeVtt(
      [{ cueId: "c1", start: 0, end: 1000 }],
      [{ cueId: id, at: 5000, duration: 1200 }],
      [cue("c1", "One."), cue(id, "Two.")],
    );
    expect(out).not.toContain(id);
    expect(out).toContain("NOTE pause 5000 ms, duration 1200 ms\nTwo.\n");
    const parsed = parseVtt(out);
    expect(parsed.ok && parsed.value.map((c) => c.text)).toEqual(["One."]);
    expect(validateVtt(out).ok).toBe(true);
  });

  it("gates a cueId containing --> in the NOTE header like a timed id (audit finding 2)", () => {
    const id = "evil --> thing";
    const out = serializeVtt([], [{ cueId: id, at: 1000, duration: 500 }], [cue(id, "Two.")]);
    expect(out).not.toContain(id);
    expect(out).toContain("NOTE pause 1000 ms, duration 500 ms\nTwo.\n");
    expect(parseVtt(out).ok).toBe(true);
  });

  it("parses an identifier line containing --> when a timing line follows (audit finding 8)", () => {
    const r = parseVtt("WEBVTT\n\narrow --> id\n00:01.000 --> 00:02.000\nHello\n");
    expect(r).toMatchObject({
      ok: true,
      value: [{ id: "arrow --> id", start: 1000, end: 2000, text: "Hello" }],
    });
  });

  it("still skips a NOTE block whose text contains --> (audit finding 8)", () => {
    const r = parseVtt("WEBVTT\n\nNOTE a --> b\n\n00:01.000 --> 00:02.000\nHello\n");
    expect(r).toMatchObject({ ok: true, value: [{ start: 1000, end: 2000, text: "Hello" }] });
  });
});

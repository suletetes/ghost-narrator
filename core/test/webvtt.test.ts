import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Cue, PlacedCue } from "../src/index";
import {
  formatTimestamp,
  normalizeCueText,
  parseVtt,
  serializeSidecar,
  serializeVtt,
  validateVtt,
} from "../src/webvtt";

function cue(id: string, text: string): Cue {
  return { id, shotId: "s", text, anchor: 0, duration: 1, status: "approved", confidence: 1 };
}

describe("serializeVtt (AC-VTT-1)", () => {
  it("starts with WEBVTT, uses HH:MM:SS.mmm and separates cues with a blank line", () => {
    const placed: PlacedCue[] = [
      { cueId: "c2", start: 3723004, end: 3724000 },
      { cueId: "c1", start: 1000, end: 2500 },
    ];
    const out = serializeVtt(placed, [], [cue("c1", "A door opens."), cue("c2", "Night falls.")]);
    expect(out).toBe(
      "WEBVTT\n\nc1\n00:00:01.000 --> 00:00:02.500\nA door opens.\n\nc2\n01:02:03.004 --> 01:02:04.000\nNight falls.\n",
    );
  });

  it("formats hours past 99", () => {
    expect(formatTimestamp(360000000 + 1)).toBe("100:00:00.001");
  });
});

describe("escaping (AC-VTT-2, REQ-EXP-008)", () => {
  it("escapes &, < and --> and parses back to the same normalized text", () => {
    const text = "Tom & Jerry <run> a --> b";
    const out = serializeVtt([{ cueId: "c1", start: 0, end: 1000 }], [], [cue("c1", text)]);
    expect(out).not.toContain("<run>");
    expect(out.split("\n").filter((l) => l.includes("-->")).length).toBe(1);
    const parsed = parseVtt(out);
    expect(parsed.ok && parsed.value[0]?.text).toBe(normalizeCueText(text));
  });

  it("does not double-unescape text that already looks escaped", () => {
    const out = serializeVtt(
      [{ cueId: "c1", start: 0, end: 1000 }],
      [],
      [cue("c1", "&lt; and &amp;")],
    );
    const parsed = parseVtt(out);
    expect(parsed.ok && parsed.value[0]?.text).toBe("&lt; and &amp;");
  });
});

describe("extended cues as NOTE blocks and the sidecar (PC-T04, design 6)", () => {
  it("writes an extended cue as a NOTE block with its pause and duration, and parseVtt skips it", () => {
    const out = serializeVtt(
      [{ cueId: "c1", start: 0, end: 1000 }],
      [{ cueId: "c2", at: 5000, duration: 1200 }],
      [cue("c1", "A door opens."), cue("c2", "Night falls.")],
    );
    expect(out).toContain("NOTE cueId c2: pause 5000 ms, duration 1200 ms\nNight falls.\n");
    const parsed = parseVtt(out);
    expect(parsed.ok && parsed.value.map((c) => c.text)).toEqual(["A door opens."]);
    expect(validateVtt(out).ok).toBe(true);
  });

  it("serializeSidecar writes schemaVersion 1 and integer milliseconds", () => {
    expect(JSON.parse(serializeSidecar([{ cueId: "c2", at: 5000, duration: 1200 }]))).toEqual({
      schemaVersion: 1,
      pauses: [{ cueId: "c2", atMs: 5000, durationMs: 1200 }],
    });
  });

  it("serializeSidecar writes an empty pause list when there are no pauses", () => {
    expect(JSON.parse(serializeSidecar([]))).toEqual({ schemaVersion: 1, pauses: [] });
  });
});

describe("normalizeCueText", () => {
  it("handles CRLF, blank lines, edge spaces and runs of spaces", () => {
    expect(normalizeCueText("  a   b \r\n\r\n c  \r\n")).toBe("a b\nc");
  });
  it("is idempotent", () => {
    fc.assert(
      fc.property(
        fc.string({ unit: "binary" }),
        (s) => normalizeCueText(normalizeCueText(s)) === normalizeCueText(s),
      ),
    );
  });
});

describe("parseVtt", () => {
  it("accepts MM:SS.mmm and skips NOTE blocks", () => {
    const r = parseVtt("WEBVTT\n\nNOTE extended pause at 5s\n\n00:01.500 --> 00:02.000\nHello\n");
    expect(r).toMatchObject({ ok: true, value: [{ start: 1500, end: 2000, text: "Hello" }] });
  });
  it("rejects a missing header with line 1", () => {
    expect(parseVtt("00:01.000 --> 00:02.000\nx\n")).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION", message: expect.stringContaining("Line 1") },
    });
  });
});

describe("validateVtt (AC-VTT-3)", () => {
  const ok =
    "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nOne.\n\n00:00:02.000 --> 00:00:03.000\nTwo.\n";
  it("accepts touching cues", () => {
    expect(validateVtt(ok)).toEqual({ ok: true, value: { cueCount: 2 } });
  });
  const bad: Array<[string, string, string]> = [
    [
      "overlapping cues",
      "WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nA\n\n00:00:02.000 --> 00:00:04.000\nB\n",
      "Line 6",
    ],
    ["start not before end", "WEBVTT\n\n00:00:02.000 --> 00:00:02.000\nA\n", "Line 3"],
    ["missing header", "00:00:01.000 --> 00:00:02.000\nA\n", "Line 1"],
    ["malformed timestamp", "WEBVTT\n\n00:00:1.000 --> 00:00:02.000\nA\n", "Line 3"],
    [
      "cues out of order",
      "WEBVTT\n\n00:00:05.000 --> 00:00:06.000\nA\n\n00:00:01.000 --> 00:00:02.000\nB\n",
      "Line 6",
    ],
    ["empty text", "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n", "Line 3"],
  ];
  for (const [name, text, line] of bad) {
    it(`reports ${name} with ${line}`, () => {
      expect(validateVtt(text)).toMatchObject({
        ok: false,
        error: { message: expect.stringContaining(line) },
      });
    });
  }
});

describe("validate:vtt command (AC-VTT-3)", () => {
  const cli = join(__dirname, "../src/webvtt/cli.ts");
  const run = (file: string) =>
    spawnSync("node", ["--experimental-strip-types", "--no-warnings", cli, file], {
      encoding: "utf8",
    });

  it("exits 0 for a valid fixture", () => {
    const r = run(join(__dirname, "fixtures/valid.vtt"));
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("valid, 2 cue(s)");
  });
  it("exits non-zero with a line number for an overlapping fixture", () => {
    const r = run(join(__dirname, "fixtures/overlap.vtt"));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("Line 6");
  });
  it("exits non-zero for a file with a missing header", () => {
    const f = join(mkdtempSync(join(tmpdir(), "vtt-")), "bad.vtt");
    writeFileSync(f, "00:00:01.000 --> 00:00:02.000\nA\n");
    expect(run(f).status).toBe(1);
  });
  it("exits 2 without an argument", () => {
    const r = execFileSyncStatus();
    expect(r).toBe(2);
  });
  function execFileSyncStatus(): number {
    try {
      execFileSync("node", ["--experimental-strip-types", "--no-warnings", cli], {
        stdio: "ignore",
      });
      return 0;
    } catch (e) {
      return (e as { status: number }).status;
    }
  }
});

describe("P7 round trip", () => {
  // P7, REQ-EXP-001, REQ-EXP-002, REQ-EXP-008: serialize then parse keeps starts, ends and normalized text. 10000 runs (gate G4).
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
    const arbCues = fc.array(
      fc.record({
        gap: fc.integer({ min: 0, max: 5_000_000 }),
        len: fc.integer({ min: 1, max: 20_000 }),
        text: arbText,
      }),
      { maxLength: 12 },
    );
    fc.assert(
      fc.property(arbCues, (rows) => {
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
      { numRuns: 10000 },
    );
  });
});

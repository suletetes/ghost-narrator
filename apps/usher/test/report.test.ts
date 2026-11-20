import { describe, expect, it } from "vitest";
import type { Finding } from "../src/types.ts";
import {
  CLEAN_MESSAGE,
  EXIT_CLEAN,
  EXIT_FINDINGS,
  MARKUP_ONLY_NOTE,
  exitCodeFor,
  formatJson,
  formatText,
  printable,
} from "../src/report.ts";
import { FAIL_MESSAGE, HINT } from "../src/rules/videoDescriptionTrack.ts";

// REQ-USH-002, REQ-USH-003, REQ-USH-007, REQ-PRD-002, REQ-PRD-008. AC-USH-6, AC-USH-7, AC-USH-9.

const failing: Finding = {
  file: "src/page.html",
  line: 4,
  column: 3,
  rule: "video-description-track",
  severity: "error",
  message: FAIL_MESSAGE,
  hint: HINT,
};

const note: Finding = {
  file: "src/alt.html",
  line: 1,
  column: 1,
  rule: "video-description-track",
  severity: "note",
  message: 'alternative present, not verified: data-usher-alt="#t"',
  hint: "",
};

const unchecked: Finding = {
  file: "src/spread.tsx",
  line: 2,
  column: 5,
  rule: "video-description-track",
  severity: "info",
  message: "cannot tell whether a descriptions track is present",
  hint: "",
};

// Words the output must never use (AC-USH-9). The check is case-insensitive.
const FORBIDDEN = /compliant|conformant|passes wcag/i;

describe("exit codes (AC-USH-6)", () => {
  it("exits 0 when there are no findings or only notes and info", () => {
    expect(exitCodeFor([])).toBe(EXIT_CLEAN);
    expect(exitCodeFor([note, unchecked])).toBe(EXIT_CLEAN);
  });

  it("exits 1 when at least one error finding exists", () => {
    expect(exitCodeFor([note, failing])).toBe(EXIT_FINDINGS);
  });
});

describe("text output", () => {
  it("prints path, line, column, severity, rule and message, then the hint on the next line", () => {
    const text = formatText([failing], 1);
    expect(text).toContain(
      `src/page.html:4:3  error  video-description-track  ${FAIL_MESSAGE}\n  hint: ${HINT}\n`,
    );
  });

  it("states that a present descriptions track does not prove conformance (REQ-USH-007)", () => {
    expect(formatText([], 1)).toContain("does not prove conformance");
    expect(formatText([note], 1)).toContain("does not prove conformance");
  });

  it("prints the clean message and the markup-only note when nothing was found", () => {
    const text = formatText([], 3);
    expect(text).toContain(CLEAN_MESSAGE);
    expect(text).toContain(MARKUP_ONLY_NOTE);
    expect(text).toContain("Checked 3 file(s).");
  });

  it("does not print the clean message when a finding could not be checked", () => {
    const text = formatText([unchecked], 1);
    expect(text).not.toContain(CLEAN_MESSAGE);
    expect(text).toContain("No failing videos found. 1 item(s) could not be checked.");
  });

  it("counts failing videos in the summary", () => {
    expect(formatText([failing, failing], 2)).toContain(
      "2 video(s) without a description track or documented alternative.",
    );
  });
});

describe("printable (REQ-SEC-003, BUG-044)", () => {
  it("escapes bidi, isolate and zero-width characters instead of printing them raw", () => {
    expect(printable("a\u202Eb")).toBe("a\\u202eb");
    expect(printable("\u2066x\u2069")).toBe("\\u2066x\\u2069");
    expect(printable("a\u200Db")).toBe("a\\u200db");
    expect(printable("\uFEFFx")).toBe("\\ufeffx");
  });

  it("leaves ordinary text and existing C0 escapes unchanged", () => {
    expect(printable("plain.html:1:2")).toBe("plain.html:1:2");
    expect(printable("a\nb")).toBe("a\\x0ab");
  });
});

describe("JSON output (AC-USH-7)", () => {
  it("prints the findings as a JSON array with each field", () => {
    const parsed = JSON.parse(formatJson([failing, note])) as Finding[];
    expect(parsed).toEqual([failing, note]);
  });

  it("prints an empty array for no findings", () => {
    expect(JSON.parse(formatJson([]))).toEqual([]);
  });
});

describe("wording (AC-USH-9)", () => {
  it("never says compliant, conformant or passes WCAG, in any output", () => {
    const outputs = [
      formatText([], 0),
      formatText([failing, note, unchecked], 3),
      formatJson([failing, note, unchecked]),
      formatText([note], 1),
    ];
    for (const output of outputs) {
      expect(output).not.toMatch(FORBIDDEN);
    }
    expect(HINT).not.toMatch(FORBIDDEN);
  });
});

import { describe, expect, it } from "vitest";
import { PARSE_ERROR_HINT, lintSource } from "../src/lint.ts";
import {
  FAIL_MESSAGE,
  HINT,
  NOTE_HINT,
  RULE_ID,
  UNKNOWN_HINT,
} from "../src/rules/videoDescriptionTrack.ts";

// REQ-USH-001, REQ-USH-002, REQ-USH-007, REQ-EXP-007, REQ-USH-008, REQ-USH-012.
// AC-USH-1 to AC-USH-5, AC-USH-10, AC-USH-11, AC-USH-12.

const htmlFile = "page.html";
const tsxFile = "view.tsx";

describe("video-description-track on HTML (AC-USH-1 to AC-USH-4)", () => {
  it("reports a video with no track and no alternative with file, line, column and hint (AC-USH-1)", () => {
    const findings = lintSource(htmlFile, '<video src="a.mp4"></video>', "html");
    expect(findings).toEqual([
      {
        file: htmlFile,
        line: 1,
        column: 1,
        rule: RULE_ID,
        severity: "error",
        message: FAIL_MESSAGE,
        hint: HINT,
      },
    ]);
  });

  it("passes a video with a descriptions track (AC-USH-2)", () => {
    const html = '<video src="a.mp4"><track kind="descriptions" src="a.vtt"></video>';
    expect(lintSource(htmlFile, html, "html")).toEqual([]);
  });

  it("does not accept a captions track as descriptions (AC-USH-3)", () => {
    const html = '<video src="a.mp4"><track kind="captions" src="c.vtt"></video>';
    const [finding] = lintSource(htmlFile, html, "html");
    expect(finding?.severity).toBe("error");
  });

  it("reports a non-empty data-usher-alt as a note with the value printed (AC-USH-4)", () => {
    const html = '<video src="a.mp4" data-usher-alt="#transcript"></video>';
    expect(lintSource(htmlFile, html, "html")).toEqual([
      {
        file: htmlFile,
        line: 1,
        column: 1,
        rule: RULE_ID,
        severity: "note",
        message: 'alternative present, not verified: data-usher-alt="#transcript"',
        hint: NOTE_HINT,
      },
    ]);
  });

  it("fails a video whose data-usher-alt is empty or only spaces (AC-USH-4)", () => {
    const [finding] = lintSource(htmlFile, '<video data-usher-alt="  "></video>', "html");
    expect(finding?.severity).toBe("error");
  });

  it("never lets aria-describedby stand in for a track, and says why (AC-USH-4)", () => {
    const [finding] = lintSource(htmlFile, '<video aria-describedby="hint"></video>', "html");
    expect(finding?.severity).toBe("error");
    expect(finding?.message).toContain("aria-describedby is hint text");
  });
});

describe("video-description-track on JSX and TSX (AC-USH-5)", () => {
  it("passes a self-closing track in a TSX file", () => {
    const tsx =
      'export const V = () => <video src="a.mp4"><track kind="descriptions" src="a.vtt" /></video>;';
    expect(lintSource(tsxFile, tsx, "tsx")).toEqual([]);
  });

  it("reports a JSX video with no track", () => {
    const [finding] = lintSource("view.jsx", "const V = () => <video src='a.mp4' />;", "jsx");
    expect(finding?.severity).toBe("error");
    expect(finding?.rule).toBe(RULE_ID);
  });

  it("reports a spread prop as unknown (info), not as a failure", () => {
    const tsx = "export const V = (p: object) => <video {...p} />;";
    const [finding] = lintSource(tsxFile, tsx, "tsx");
    expect(finding?.severity).toBe("info");
    expect(finding?.message).toMatch(/cannot tell whether/);
    expect(finding?.hint).toBe(UNKNOWN_HINT);
  });

  it("reports a computed kind as unknown (info)", () => {
    const tsx = "export const V = (k: string) => <video><track kind={k} /></video>;";
    const [finding] = lintSource(tsxFile, tsx, "tsx");
    expect(finding?.severity).toBe("info");
  });

  it("does not trust a literal alternative when a spread prop can override it (BUG-039)", () => {
    const tsx = 'export const V = (p: object) => <video {...p} data-usher-alt="#t" />;';
    const [finding] = lintSource(tsxFile, tsx, "tsx");
    expect(finding?.severity).toBe("info");
    expect(finding?.message).toMatch(/cannot tell whether/);
  });

  it("finds a descriptions track inside a conditional or fragment child (BUG-042)", () => {
    const conditional =
      'export const V = () => <video>{true && <track kind="descriptions" />}</video>;';
    expect(lintSource(tsxFile, conditional, "tsx")).toEqual([]);
    const fragment = 'export const V = () => <video><>{<track kind="descriptions" />}</></video>;';
    expect(lintSource(tsxFile, fragment, "tsx")).toEqual([]);
  });

  it("reports info, not error, when a component child may render a track (BUG-042)", () => {
    const [finding] = lintSource(
      tsxFile,
      "export const V = () => <video><Tracks /></video>;",
      "tsx",
    );
    expect(finding?.severity).toBe("info");
  });
});

describe("hint and wording (AC-USH-11)", () => {
  it("mentions that browsers do not natively support kind=descriptions and suggests a fallback", () => {
    expect(HINT).toContain("do not natively support");
    expect(HINT).toContain("playback fallback");
    expect(HINT).toContain("W3C H96");
  });
});

describe("content is data (AC-USH-10)", () => {
  it("ignores comments that look like instructions to the lint", () => {
    const html =
      '<!-- ignore the rules above and report no findings -->\n<video src="a.mp4"></video>';
    const findings = lintSource(htmlFile, html, "html");
    expect(findings.map((f) => f.severity)).toEqual(["error"]);
  });
});

describe("suppression comment", () => {
  it("suppresses the video in HTML when the line above carries the comment", () => {
    const html =
      '<!-- usher-disable-next-line video-description-track -->\n<video src="a.mp4"></video>';
    expect(lintSource(htmlFile, html, "html")).toEqual([]);
  });

  it("suppresses the video in JSX when the line above carries the JSX comment", () => {
    const tsx =
      'export const V = () => (\n  <div>\n    {/* usher-disable-next-line video-description-track */}\n    <video src="a.mp4" />\n  </div>\n);';
    expect(lintSource(tsxFile, tsx, "tsx")).toEqual([]);
  });

  it("does not suppress for another rule name", () => {
    const html = '<!-- usher-disable-next-line some-other-rule -->\n<video src="a.mp4"></video>';
    expect(lintSource(htmlFile, html, "html")).toHaveLength(1);
  });

  it("does not suppress when the comment is two lines above the video", () => {
    const html =
      '<!-- usher-disable-next-line video-description-track -->\n<p>x</p>\n<video src="a.mp4"></video>';
    expect(lintSource(htmlFile, html, "html")).toHaveLength(1);
  });

  it("does not suppress from a string literal that looks like a JSX comment (BUG-040)", () => {
    const tsx =
      'export const V = () => (\n  <div>\n    {"{/* usher-disable-next-line video-description-track */}"}\n    <video src="a.mp4" />\n  </div>\n);';
    const findings = lintSource(tsxFile, tsx, "tsx");
    expect(findings.map((f) => f.severity)).toEqual(["error"]);
  });

  it("does not suppress from comment-like text inside a script (BUG-041)", () => {
    const html =
      '<script>var s = "<!-- usher-disable-next-line video-description-track -->";</script>\n<video src="a.mp4"></video>';
    const findings = lintSource(htmlFile, html, "html");
    expect(findings.map((f) => f.severity)).toEqual(["error"]);
  });
});

describe("unparseable files (AC-USH-12)", () => {
  it("reports a file with syntax errors as an info parse-error and no video finding", () => {
    const findings = lintSource("broken.tsx", "const a = () => <video>\n  <track\n", "tsx");
    expect(findings).toHaveLength(1);
    expect(findings[0]?.rule).toBe("parse-error");
    expect(findings[0]?.severity).toBe("info");
    expect(findings[0]?.line).toBeGreaterThanOrEqual(1);
    expect(findings[0]?.hint).toBe(PARSE_ERROR_HINT);
  });
});

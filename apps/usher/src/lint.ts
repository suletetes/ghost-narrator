import { parseHtml } from "./parse/html.ts";
import { parseJsx } from "./parse/jsx.ts";
import { evaluateVideo, type Syntax } from "./rules/videoDescriptionTrack.ts";
import type { Finding } from "./types.ts";

/** Rule id for a file that cannot be parsed. It is informational and does not fail the run (AC-USH-12). */
export const PARSE_ERROR_RULE = "parse-error";

/** Hint for a `parse-error` finding (REQ-USH-008). */
export const PARSE_ERROR_HINT =
  "Fix the syntax error at this position so Usher can check the file.";

/**
 * Lints the source of one file. The syntax is the file extension: `html`, `jsx` or `tsx`. The file
 * is only read, never written or executed (AC-USH-8, AC-USH-10).
 */
export function lintSource(file: string, source: string, syntax: Syntax): Finding[] {
  const parsed = syntax === "html" ? parseHtml(source) : parseJsx(source, file);
  if (!parsed.ok) {
    return [
      {
        file,
        line: parsed.line,
        column: parsed.column,
        rule: PARSE_ERROR_RULE,
        severity: "info",
        message: `file could not be parsed and was skipped: ${parsed.message}`,
        hint: PARSE_ERROR_HINT,
      },
    ];
  }

  // Suppression comes from real comment nodes/ranges reported by the parser, not from raw source
  // lines, so a string literal or script text that looks like a directive is not a suppression
  // (BUG-040/041). A video is suppressed when a directive comment starts on the line above it.
  const suppressionLines = parsed.suppressionLines ?? [];
  const findings: Finding[] = [];
  for (const video of parsed.videos) {
    if (suppressionLines.includes(video.line - 1)) continue;
    const finding = evaluateVideo(video, file);
    if (finding !== null) findings.push(finding);
  }
  return findings;
}

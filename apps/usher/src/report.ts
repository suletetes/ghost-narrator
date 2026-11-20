import type { Finding } from "./types.ts";

/** Printed when no video fails and nothing was left unchecked (AC-USH-9). */
export const CLEAN_MESSAGE =
  "No videos without a description track or documented alternative found.";

/**
 * Printed on every text run. A clean run is a markup check only, and a present track does not prove
 * conformance (AC-USH-9, REQ-USH-007, REQ-PRD-002).
 */
export const MARKUP_ONLY_NOTE =
  "This scan checks markup only. A present descriptions track does not prove conformance, and the scan does not judge whether a description is accurate or useful.";

export const EXIT_CLEAN = 0;
export const EXIT_FINDINGS = 1;
export const EXIT_USAGE = 2;

/**
 * Shows a file name or a value as text that cannot change the terminal. C0 (U+0000 to U+001F),
 * DEL (U+007F) and C1 (U+0080 to U+009F, which includes the single-character CSI at U+009B)
 * become `\xNN` escapes. Bidi controls, zero-width/format characters and line/paragraph
 * separators become `\uNNNN` escapes so they cannot reorder or forge a line of output (BUG-044).
 * File names and rule values are untrusted (REQ-SEC-003).
 */
function isFormatCharacter(code: number): boolean {
  return (
    code === 0x00ad || // soft hyphen
    code === 0x061c || // Arabic letter mark
    code === 0x180e || // Mongolian vowel separator
    (code >= 0x200b && code <= 0x200f) || // zero-width space/joiners and LRM/RLM
    (code >= 0x2028 && code <= 0x202e) || // line/paragraph separators and bidi embedding/override
    (code >= 0x2060 && code <= 0x206f) || // word joiner, invisible operators, bidi isolates
    code === 0xfeff || // BOM / zero-width no-break space
    (code >= 0xfff9 && code <= 0xfffb) // interlinear annotation controls
  );
}

export function printable(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      out += `\\x${code.toString(16).padStart(2, "0")}`;
    } else if (isFormatCharacter(code)) {
      out += `\\u${code.toString(16).padStart(4, "0")}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function countOf(findings: readonly Finding[], severity: Finding["severity"]): number {
  return findings.filter((finding) => finding.severity === severity).length;
}

/** Exit 1 when any `error` finding exists. `info` and `note` findings do not change the code (AC-USH-6). */
export function exitCodeFor(findings: readonly Finding[]): number {
  return countOf(findings, "error") > 0 ? EXIT_FINDINGS : EXIT_CLEAN;
}

/** JSON array of findings with file, line, column, rule, severity, message and hint (AC-USH-7). */
export function formatJson(findings: readonly Finding[]): string {
  return `${JSON.stringify(findings, null, 2)}\n`;
}

/**
 * Text output: one line per finding as `path:line:col  severity  rule  message`, with the hint on
 * the next line when there is one, then a summary. The path and message are shown with `printable`.
 */
export function formatText(findings: readonly Finding[], fileCount: number): string {
  const lines: string[] = [];
  for (const finding of findings) {
    lines.push(
      `${printable(finding.file)}:${finding.line}:${finding.column}  ${finding.severity}  ${finding.rule}  ${printable(finding.message)}`,
    );
    if (finding.hint !== "") lines.push(`  hint: ${finding.hint}`);
  }

  const errors = countOf(findings, "error");
  const unchecked = countOf(findings, "info");
  if (errors > 0) {
    lines.push(`${errors} video(s) without a description track or documented alternative.`);
  } else if (unchecked > 0) {
    lines.push(`No failing videos found. ${unchecked} item(s) could not be checked.`);
  } else {
    lines.push(CLEAN_MESSAGE);
  }
  lines.push(MARKUP_ONLY_NOTE);
  lines.push(`Checked ${fileCount} file(s).`);
  return `${lines.join("\n")}\n`;
}

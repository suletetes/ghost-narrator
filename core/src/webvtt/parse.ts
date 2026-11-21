import type { Millis } from "../index.ts";
import { err, ok } from "../result.ts";
import type { Result } from "../result.ts";

// Imports in this folder carry the .ts extension so `validate:vtt` runs under plain Node.

export interface ParsedCue {
  /** Identifier line, when the file has one. */
  id?: string;
  start: Millis;
  end: Millis;
  text: string;
  /** 1-based line of the timing line, for error messages. */
  line: number;
}

/**
 * Control characters (C0 except line feed, DEL, C1) and bidi embedding, override and isolate
 * controls. They are invisible in a player, and a bidi override can make cue text read differently
 * from what the reviewer approved (audit finding 10), so the export drops them.
 */
// The control characters are the point of this pattern, so the lint rule against them is off here.
// eslint-disable-next-line no-control-regex
const HIDDEN_CONTROLS = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;

/**
 * CRLF, lone CR and the Unicode line and paragraph separators become LF, a tab becomes a space,
 * hidden controls are removed, each line is trimmed, blank lines are dropped and runs of spaces
 * collapse to one. Idempotent. Needed because a blank line would end a cue (REQ-EXP-002).
 */
export function normalizeCueText(text: string): string {
  return text
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(/\t/g, " ")
    .replace(HIDDEN_CONTROLS, "")
    .split("\n")
    .map((line) => line.trim().replace(/ {2,}/g, " "))
    .filter((line) => line !== "")
    .join("\n");
}

/** Escape markup and timing syntax (REQ-EXP-008). `-->` becomes `--&gt;` because `>` is escaped. */
export function escapeCueText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function unescapeCueText(text: string): string {
  return text.replace(/&(amp|lt|gt);/g, (_, name: string) =>
    name === "amp" ? "&" : name === "lt" ? "<" : ">",
  );
}

const TS = String.raw`(?:(\d{2,}):)?([0-5]\d):([0-5]\d)\.(\d{3})`;
const TIMING = new RegExp(`^${TS} --> ${TS}(?:[ \\t].*)?$`);

function toMillis(h: string | undefined, m: string, s: string, ms: string): Millis {
  return (Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s)) * 1000 + Number(ms);
}

const SKIPPED_BLOCK = /^(NOTE|STYLE|REGION)(?:[ \t]|$)/;

/** Parse a WebVTT file. Accepts `MM:SS.mmm` and `HH:MM:SS.mmm`, skips NOTE, STYLE and REGION blocks. */
export function parseVtt(input: string): Result<ParsedCue[]> {
  const lines = input.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/);
  if (!/^WEBVTT(?:[ \t].*)?$/.test(lines[0] ?? "")) {
    return err("E_VALIDATION", "Line 1: the file must start with WEBVTT.");
  }
  const cues: ParsedCue[] = [];
  let i = 1;
  while (i < lines.length) {
    if ((lines[i] ?? "") === "") {
      i++;
      continue;
    }
    const blockStart = i;
    const block: string[] = [];
    while (i < lines.length && (lines[i] ?? "") !== "") block.push(lines[i++] as string);
    const first = block[0] as string;
    const secondIsTiming = TIMING.test(block[1] ?? "");
    // A skipped block is skipped only when it has no separate timing line. Its text may contain
    // `-->`, and an identifier line may contain `-->` too; neither makes a full timing line.
    if (SKIPPED_BLOCK.test(first) && !secondIsTiming) continue;

    const timingIndex = TIMING.test(first) ? 0 : secondIsTiming ? 1 : first.includes("-->") ? 0 : 1;
    const timingLine = block[timingIndex];
    const line = blockStart + timingIndex + 1;
    if (timingLine === undefined)
      return err("E_VALIDATION", `Line ${line}: a cue needs a timing line.`);
    const m = TIMING.exec(timingLine);
    if (!m) return err("E_VALIDATION", `Line ${line}: malformed timing line.`);
    const cue: ParsedCue = {
      start: toMillis(m[1], m[2] as string, m[3] as string, m[4] as string),
      end: toMillis(m[5], m[6] as string, m[7] as string, m[8] as string),
      text: unescapeCueText(block.slice(timingIndex + 1).join("\n")),
      line,
    };
    if (timingIndex === 1) cue.id = block[0] as string;
    cues.push(cue);
  }
  return ok(cues);
}

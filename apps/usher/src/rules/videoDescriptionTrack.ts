import { classifyAlternative } from "../alternative.ts";
import type { AttrValue, Finding, VideoFacts } from "../types.ts";

/** Stable rule id. Projects suppress it by this name (usher design 4). */
export const RULE_ID = "video-description-track";

export const FAIL_MESSAGE =
  'video has no <track kind="descriptions"> and no documented alternative';

/** Written in place of a verdict when a spread prop or a computed value hides the answer. */
export const UNKNOWN_MESSAGE =
  "cannot tell whether a descriptions track is present: a spread prop or a computed value hides it";

export const ARIA_NOTE = "aria-describedby is hint text and is not a documented alternative";

/** Advice only. It does not claim that a page fails any criterion (usher design 3). */
export const HINT =
  'Add <track kind="descriptions" src="..."> and a playback fallback, because browsers do not natively support it (W3C H96). Ghost Narrator can produce the WebVTT file.';

/** Hint for a `note`. Usher prints the alternative and does not check that it exists (AC-USH-4). */
export const NOTE_HINT =
  "Usher does not check that this alternative exists or describes the video. Check it by hand.";

/** Hint for an `info` finding where a spread prop or computed value hides the answer (AC-USH-5). */
export const UNKNOWN_HINT =
  "Replace the spread prop or computed value with literal attributes so Usher can check this video, or check it by hand.";

export type Syntax = "html" | "jsx" | "tsx";

const HTML_SUPPRESSION = /^\s*<!--\s*usher-disable-next-line video-description-track\s*-->\s*$/;
const JSX_SUPPRESSION = /^\s*\{\/\*\s*usher-disable-next-line video-description-track\s*\*\/\}\s*$/;

/**
 * True when a comment's text is the suppression directive for this rule, in the HTML or JSX form
 * given in usher design 4. Both parsers use this on real comment nodes/ranges only, so a string
 * literal or script text that merely looks like a comment cannot suppress a finding (BUG-040/041).
 */
export function isSuppressionComment(text: string, syntax: Syntax): boolean {
  const pattern = syntax === "html" ? HTML_SUPPRESSION : JSX_SUPPRESSION;
  return pattern.test(text.trim());
}

/**
 * Kept for callers that only have a raw line. The lint itself uses parser-derived comment lines
 * (see `suppressionLines` on `ParseResult`), which is why this cannot be spoofed by string content.
 */
export function isSuppressed(previousLine: string | undefined, syntax: Syntax): boolean {
  if (previousLine === undefined) return false;
  return isSuppressionComment(previousLine, syntax);
}

function literalOf(value: AttrValue): string | undefined {
  return value.kind === "literal" ? value.value : undefined;
}

/**
 * Applies the rule to one video. Returns null when the video has a descriptions track. Otherwise
 * returns a `note` when a non-empty `data-usher-alt` is present, an `info` when a spread prop or a
 * computed value hides the answer, or an `error` when neither a track nor an alternative exists.
 */
export function evaluateVideo(video: VideoFacts, file: string): Finding | null {
  const hasDescriptionsTrack = video.tracks.some(
    (track) =>
      track.kind.kind === "literal" && track.kind.value.trim().toLowerCase() === "descriptions",
  );
  if (hasDescriptionsTrack) return null;

  const alternative = literalOf(video.dataUsherAlt);
  const verdict = classifyAlternative({
    hasDescriptionsTrack,
    dataUsherAlt: alternative,
    ariaDescribedBy: literalOf(video.ariaDescribedBy),
  });
  const position = { file, line: video.line, column: video.column, rule: RULE_ID };

  // Check what may be hidden before trusting a literal `data-usher-alt`: a spread prop on the
  // video can override that literal at runtime, so it must not be reported as a verified note
  // (BUG-039). The same applies to children we could not inspect statically (BUG-042).
  const unknown =
    video.spread ||
    video.opaqueChildren === true ||
    video.dataUsherAlt.kind === "dynamic" ||
    video.tracks.some((track) => track.spread || track.kind.kind === "dynamic");
  if (unknown) {
    return { ...position, severity: "info", message: UNKNOWN_MESSAGE, hint: UNKNOWN_HINT };
  }

  if (verdict.kind === "explicit" && alternative !== undefined) {
    return {
      ...position,
      severity: "note",
      message: `alternative present, not verified: data-usher-alt=${JSON.stringify(alternative)}`,
      hint: NOTE_HINT,
    };
  }

  if (verdict.failsRun) {
    const message = verdict.kind === "info-only" ? `${FAIL_MESSAGE}; ${ARIA_NOTE}` : FAIL_MESSAGE;
    return { ...position, severity: "error", message, hint: HINT };
  }
  return null;
}

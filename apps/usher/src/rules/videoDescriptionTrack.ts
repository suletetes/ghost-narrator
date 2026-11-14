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
 * True when the line above a video carries the suppression comment for this rule. The comment is
 * the HTML or JSX form given in usher design 4. Any other line does not suppress.
 */
export function isSuppressed(previousLine: string | undefined, syntax: Syntax): boolean {
  if (previousLine === undefined) return false;
  const pattern = syntax === "html" ? HTML_SUPPRESSION : JSX_SUPPRESSION;
  return pattern.test(previousLine);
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

  if (verdict.kind === "explicit" && alternative !== undefined) {
    return {
      ...position,
      severity: "note",
      message: `alternative present, not verified: data-usher-alt=${JSON.stringify(alternative)}`,
      hint: NOTE_HINT,
    };
  }

  const unknown =
    video.spread ||
    video.dataUsherAlt.kind === "dynamic" ||
    video.tracks.some((track) => track.spread || track.kind.kind === "dynamic");
  if (unknown) {
    return { ...position, severity: "info", message: UNKNOWN_MESSAGE, hint: UNKNOWN_HINT };
  }

  if (verdict.failsRun) {
    const message = verdict.kind === "info-only" ? `${FAIL_MESSAGE}; ${ARIA_NOTE}` : FAIL_MESSAGE;
    return { ...position, severity: "error", message, hint: HINT };
  }
  return null;
}

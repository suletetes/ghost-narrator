/**
 * `error` fails the run. `note` and `info` do not (AC-USH-4, AC-USH-12).
 */
export type Severity = "error" | "info" | "note";

/** One finding. Line and column are 1-based. */
export interface Finding {
  file: string;
  line: number;
  column: number;
  rule: string;
  severity: Severity;
  message: string;
  hint: string;
}

/**
 * An attribute value as far as the parser can tell. `absent` means the attribute is not written.
 * `literal` is a string the file itself states. `dynamic` is a value computed at run time, which
 * the lint cannot read (AC-USH-5).
 */
export type AttrValue =
  { kind: "absent" } | { kind: "literal"; value: string } | { kind: "dynamic" };

/** A `<track>` child of a video element. `spread` is true when a spread prop may set anything. */
export interface TrackFacts {
  kind: AttrValue;
  spread: boolean;
}

/** A `<video>` element with the facts the rule needs. */
export interface VideoFacts {
  line: number;
  column: number;
  dataUsherAlt: AttrValue;
  /** Hint text only. It never counts as an alternative (AC-USH-4). */
  ariaDescribedBy: AttrValue;
  /** True when a spread prop on the video may set `data-usher-alt`. */
  spread: boolean;
  tracks: TrackFacts[];
  /**
   * True when a child (a fragment, conditional, component or spread child) might render a track
   * the parser cannot see. The rule reports `info` rather than a false `error` in that case
   * (BUG-042). Optional so callers that build VideoFacts directly stay compatible.
   */
  opaqueChildren?: boolean;
}

export type ParseResult =
  | {
      ok: true;
      videos: VideoFacts[];
      /** 1-based lines of real suppression comments, taken from the parser rather than raw text. */
      suppressionLines?: readonly number[];
    }
  | { ok: false; line: number; column: number; message: string };

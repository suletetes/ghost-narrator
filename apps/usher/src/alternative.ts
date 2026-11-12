/**
 * Classifies how a video element offers an alternative to a descriptions track.
 *
 * Only an explicit `data-usher-alt` marker counts as a documented alternative
 * (AC-USH-4). `aria-describedby` is ordinary hint text on many pages, so it is
 * reported as information and never lets a video pass (GAP-041).
 */
export type AlternativeKind = "explicit" | "info-only" | "none";

export type AlternativeSeverity = "error" | "info" | "note";

export interface AlternativeResult {
  readonly kind: AlternativeKind;
  readonly severity: AlternativeSeverity;
  readonly failsRun: boolean;
}

export interface VideoAttributes {
  readonly hasDescriptionsTrack: boolean;
  /** Value of the `data-usher-alt` attribute, if present. */
  readonly dataUsherAlt?: string | undefined;
  /** Value of the `aria-describedby` attribute, if present. */
  readonly ariaDescribedBy?: string | undefined;
}

export function classifyAlternative(video: VideoAttributes): AlternativeResult {
  if (video.hasDescriptionsTrack) {
    return { kind: "none", severity: "note", failsRun: false };
  }
  if (video.dataUsherAlt !== undefined && video.dataUsherAlt.trim() !== "") {
    return { kind: "explicit", severity: "note", failsRun: false };
  }
  if (video.ariaDescribedBy !== undefined && video.ariaDescribedBy.trim() !== "") {
    return { kind: "info-only", severity: "error", failsRun: true };
  }
  return { kind: "none", severity: "error", failsRun: true };
}

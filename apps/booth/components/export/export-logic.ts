import type { Cue, Schedule, UnplacedReason } from "@ghost-narrator/core";
import type { PlayableCue } from "../player/player-logic";

/** The project fields the export page reads from `GET /api/projects/[id]`. */
export interface ExportView {
  cues: Array<Pick<Cue, "id" | "text" | "status"> & { duration?: Cue["duration"] | undefined }>;
  schedule: Schedule | null;
  /** Short-lived link to the stored video. Absent in older responses. */
  videoUrl?: string | null | undefined;
}

export interface BlockedCue {
  id: string;
  text: string;
  reason: string;
}

/** Plain text for each reason a cue is unplaced (REQ-SCH-018). Shared by the export and the cue list. */
export const REASON_TEXT: Record<UnplacedReason, string> = {
  "no-gap": "No gap near this shot is long enough for the cue.",
  "outside-tolerance": "The nearest gap is more than the allowed distance from the shot.",
  "order-conflict": "Placing this cue would put it after a cue from a later shot.",
  "pause-budget": "The pause would be longer than the limit for one pause or for the project.",
  "pause-max": "The description is longer than the longest pause allowed for one cue.",
};

/**
 * The approved or extended cues that block the export: each is neither placed nor paused. This is
 * the rule the server applies in `buildExport` (AC-EXP-1, REQ-EXP-009), so the page can show the
 * same list before a request is sent.
 */
export function blockedCues(view: ExportView): BlockedCue[] {
  const schedule = view.schedule;
  if (!schedule) return [];
  const placed = new Set(schedule.placed.map((p) => p.cueId));
  const paused = new Set(schedule.pauses.map((p) => p.cueId));
  return view.cues
    .filter(
      (c) =>
        (c.status === "approved" || c.status === "extended") &&
        !placed.has(c.id) &&
        !paused.has(c.id),
    )
    .map((c) => {
      const code: UnplacedReason | undefined = schedule.reasons?.[c.id];
      return {
        id: c.id,
        text: c.text,
        reason: code ? REASON_TEXT[code] : "This cue is not placed on the timeline.",
      };
    });
}

/**
 * True when the view has a stored video and at least one approved or extended cue to narrate. This
 * only checks content. Reading the project and flagging a cue are authorised by their own routes,
 * and the audio links are short lived, so they are asked for when listening starts (REQ-EXP-007).
 */
export function canListen(view: ExportView): boolean {
  if (!view.videoUrl) return false;
  return view.cues.some((c) => c.status === "approved" || c.status === "extended");
}

/**
 * The cues the export player can play: approved and extended cues the schedule placed or paused,
 * each paired with a link fetched when listening started. An extended cue starts at its pause. Cues
 * without a link are returned in `missing`, so the player can say which audio is not available
 * (REQ-EXP-007).
 */
export function playableCuesForExport(
  view: ExportView,
  audioUrls: Record<string, string>,
): { cues: PlayableCue[]; missing: string[] } {
  const cues: PlayableCue[] = [];
  const missing: string[] = [];
  const schedule = view.schedule;
  for (const cue of view.cues) {
    if (cue.status !== "approved" && cue.status !== "extended") continue;
    const placed = schedule?.placed.find((p) => p.cueId === cue.id);
    const pause = schedule?.pauses.find((p) => p.cueId === cue.id);
    const start = cue.status === "extended" ? pause?.at : placed?.start;
    if (start === undefined) continue;
    const url = audioUrls[cue.id];
    if (url === undefined) {
      missing.push(cue.id);
      continue;
    }
    cues.push({
      id: cue.id,
      text: cue.text,
      start,
      duration: cue.duration ?? 0,
      extended: cue.status === "extended",
      audioUrl: url,
    });
  }
  return { cues, missing };
}

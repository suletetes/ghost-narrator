import type { Cue, Schedule, UnplacedReason } from "@ghost-narrator/core";

/** The project fields the export page reads from `GET /api/projects/[id]`. */
export interface ExportView {
  cues: Array<Pick<Cue, "id" | "text" | "status">>;
  schedule: Schedule | null;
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

"use client";

import { REASON_TEXT } from "../export/export-logic";
import type { StudioData } from "../studio/studio-model";

/** The cue as the browser needs it. Server types stay on the server. */
export interface CueView {
  id: string;
  shotId: string;
  text: string;
  status: "draft" | "approved" | "rejected" | "extended";
  duration: number;
  version: number;
  measuredHash?: string | undefined;
}

export const CUE_STATUS_TEXT: Record<CueView["status"], string> = {
  draft: "Draft",
  approved: "Approved",
  rejected: "Rejected",
  extended: "Extended",
};

/**
 * The window a cue occupies in the schedule, or the reason it has none (REQ-STU-004, REQ-REV-006,
 * AC-STU-2). A placed cue shows its window. An extended cue shows its pause. An approved cue that the
 * scheduler could not place shows the reason. Anything else has no window yet.
 */
export function placementText(cue: CueView, schedule: StudioData["schedule"] | undefined): string {
  if (!schedule) return "No window yet.";
  const placed = schedule.placed.find((p) => p.cueId === cue.id);
  if (placed) return `Window ${placed.start} to ${placed.end} ms.`;
  const pause = schedule.pauses.find((p) => p.cueId === cue.id);
  if (pause) return `Pause window ${pause.at} to ${pause.at + pause.duration} ms.`;
  if (cue.status === "approved") {
    const reason = schedule.reasons?.[cue.id];
    return reason ? `Not placed: ${REASON_TEXT[reason]}` : "Not placed. No reason recorded.";
  }
  return "No window yet.";
}

/** Status is shown as text, never by colour alone (REQ-A11Y-003). */
export function CueList({
  cues,
  selectedId,
  onSelect,
  schedule,
}: {
  cues: CueView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** The server schedule. Each row shows the cue's window or its reason when unplaced. */
  schedule?: StudioData["schedule"] | undefined;
}) {
  if (cues.length === 0) return <p>No cues yet. Analysis creates the drafts.</p>;
  return (
    <ol className="gn-stack" aria-label="Cues" style={{ listStyle: "none", padding: 0 }}>
      {cues.map((cue, index) => (
        <li key={cue.id}>
          <button
            type="button"
            className="gn-button gn-button--sm"
            aria-pressed={cue.id === selectedId}
            onClick={() => onSelect(cue.id)}
          >
            Cue {index + 1}, {CUE_STATUS_TEXT[cue.status]}, {Math.round(cue.duration)} ms
          </button>
          <span className="gn-hint"> {cue.text}</span>
          <span className="gn-hint"> {placementText(cue, schedule)}</span>
        </li>
      ))}
    </ol>
  );
}

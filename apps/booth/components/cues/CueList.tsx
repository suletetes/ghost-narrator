"use client";

import { useState } from "react";
import { REASON_TEXT } from "../export/export-logic";
import type { StudioData } from "../studio/studio-model";
import { formatMs } from "../timeline/model";
import { StatusChip } from "../ui/StatusChip";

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

export type Placement = "placed" | "paused" | "unplaced" | "none";

/** Where a cue sits in the schedule. */
export function placementOf(cue: CueView, schedule: StudioData["schedule"] | undefined): Placement {
  if (!schedule) return "none";
  if (schedule.placed.some((p) => p.cueId === cue.id)) return "placed";
  if (schedule.pauses.some((p) => p.cueId === cue.id)) return "paused";
  if (cue.status === "approved") return "unplaced";
  return "none";
}

/**
 * The window a cue occupies in the schedule, or the reason it has none (REQ-STU-004, REQ-REV-006,
 * AC-STU-2). A placed cue shows its window. An extended cue shows its pause. An approved cue that the
 * scheduler could not place shows the reason. Anything else has no window yet.
 */
export function placementText(cue: CueView, schedule: StudioData["schedule"] | undefined): string {
  if (!schedule) return "No window yet.";
  const placed = schedule.placed.find((p) => p.cueId === cue.id);
  if (placed) return `Window ${formatMs(placed.start)} to ${formatMs(placed.end)}.`;
  const pause = schedule.pauses.find((p) => p.cueId === cue.id);
  if (pause) return `Pause window ${formatMs(pause.at)} to ${formatMs(pause.at + pause.duration)}.`;
  if (cue.status === "approved") {
    const reason = schedule.reasons?.[cue.id];
    return reason ? `Not placed: ${REASON_TEXT[reason]}` : "Not placed. No reason recorded.";
  }
  return "No window yet.";
}

type Filter = "all" | CueView["status"] | "unplaced";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "draft", label: "Draft" },
  { id: "approved", label: "Approved" },
  { id: "extended", label: "Extended" },
  { id: "unplaced", label: "Unplaced" },
  { id: "rejected", label: "Rejected" },
];

const PLACEMENT_TEXT: Record<Placement, string> = {
  placed: "Placed",
  paused: "Placed with pause",
  unplaced: "Unplaced",
  none: "Not scheduled",
};

/**
 * The cue list (S05 left pane). Each row is one button with the cue number, status and length as its
 * name. Status is shown as text and an icon, never by colour alone (REQ-A11Y-003). The filter chips
 * only hide rows. Cue numbers stay the position in the full list.
 */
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
  const [filter, setFilter] = useState<Filter>("all");
  if (cues.length === 0)
    return <p className="gn-st-empty">No cues yet. Analysis creates the drafts.</p>;

  const matches = (cue: CueView, f: Filter) =>
    f === "all"
      ? true
      : f === "unplaced"
        ? placementOf(cue, schedule) === "unplaced"
        : cue.status === f;
  const visible = cues.filter((c) => matches(c, filter));

  return (
    <div className="gn-cl">
      <div className="gn-cl-head">
        <span className="gn-st-eyebrow">Cues</span>
        <span className="gn-mono gn-st-muted">
          {visible.length} of {cues.length} cues
        </span>
      </div>
      <div className="gn-chips" role="group" aria-label="Filter cues by status">
        {FILTERS.map((f) => {
          const count = f.id === "all" ? cues.length : cues.filter((c) => matches(c, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              className="gn-chip"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              {f.id === "all" ? "" : ` (${count})`}
            </button>
          );
        })}
      </div>
      <ol className="gn-cl-rows" aria-label="Cues">
        {visible.map((cue) => {
          const index = cues.indexOf(cue);
          const placement = placementOf(cue, schedule);
          return (
            <li key={cue.id}>
              <button
                type="button"
                className="gn-cl-row"
                aria-pressed={cue.id === selectedId}
                aria-label={`Cue ${index + 1}, ${CUE_STATUS_TEXT[cue.status]}, ${Math.round(cue.duration)} ms`}
                onClick={() => onSelect(cue.id)}
              >
                <span className="gn-cl-index gn-mono" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="gn-cl-body">
                  <span
                    className="gn-cl-text"
                    data-rejected={cue.status === "rejected" ? "true" : undefined}
                  >
                    {cue.text}
                  </span>
                  <span className="gn-cl-meta gn-mono">{placementText(cue, schedule)}</span>
                </span>
                <span className="gn-cl-status">
                  <StatusChip status={cue.status} />
                  <span className="gn-mono gn-cl-place" data-placement={placement}>
                    {PLACEMENT_TEXT[placement]}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {visible.length === 0 && <p className="gn-st-empty">No cue has this status.</p>}
    </div>
  );
}

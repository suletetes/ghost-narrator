"use client";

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

/** Status is shown as text, never by colour alone (REQ-A11Y-003). */
export function CueList({
  cues,
  selectedId,
  onSelect,
}: {
  cues: CueView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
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
        </li>
      ))}
    </ol>
  );
}

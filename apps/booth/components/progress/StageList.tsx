"use client";

import { useEffect, useRef } from "react";
import type { StageRecord, StageState } from "@ghost-narrator/worker";
import { announce } from "../../src/announce";

/** Stage names as the studio shows them, in pipeline order (ghost-narrator design 2.3). */
export const STAGE_LABELS: Record<string, string> = {
  probe: "Read the video details",
  shots: "Find shots",
  "title-cards": "Read title cards",
  "speech-map": "Map speech",
  drafts: "Draft descriptions",
  critic: "Check drafts",
  measure: "Measure spoken length",
  schedule: "Place cues",
};

export const STATE_TEXT: Record<StageState, string> = {
  waiting: "Waiting",
  running: "Running",
  done: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
};

/**
 * The eight stages with their state and any error code. A change of state is announced in the
 * polite live region. Focus is never moved by an update (REQ-A11Y-007).
 */
export function StageList({ stages }: { stages: StageRecord[] }) {
  const previous = useRef<Map<string, StageState> | null>(null);

  useEffect(() => {
    const before = previous.current;
    const after = new Map(stages.map((s) => [s.stage, s.state] as const));
    if (before) {
      const changed = stages.filter((s) => before.get(s.stage) !== s.state);
      if (changed.length > 0) {
        announce(
          changed
            .map((s) => `${STAGE_LABELS[s.stage] ?? s.stage}: ${STATE_TEXT[s.state]}`)
            .join(". "),
        );
      }
    }
    previous.current = after;
  }, [stages]);

  return (
    <ol className="gn-stages" aria-label="Analysis stages">
      {stages.map((s, index) => (
        <li key={s.stage} className="gn-stage" data-state={s.state}>
          <span className="gn-stage-dot gn-mono" aria-hidden="true">
            {s.state === "done" ? <StageTick /> : index + 1}
          </span>
          <span className="gn-stage-body">
            <span className="gn-stage-name">{STAGE_LABELS[s.stage] ?? s.stage}</span>
            <span className="gn-stage-state">
              <strong>{STATE_TEXT[s.state]}</strong>
              {s.errorCode && <span className="gn-mono"> ({s.errorCode})</span>}
            </span>
            {s.failedShots.length > 0 && (
              <ul className="gn-stage-fails">
                {s.failedShots.map((f) => (
                  <li key={`${f.shotId}-${f.errorCode}`}>
                    Shot {f.shotId}: {f.errorCode}
                  </li>
                ))}
              </ul>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

function StageTick() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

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
    <ol className="gn-stack" aria-label="Analysis stages" style={{ listStyle: "none", padding: 0 }}>
      {stages.map((s, index) => (
        <li key={s.stage}>
          <span className="gn-mono">{index + 1}.</span>{" "}
          <span>{STAGE_LABELS[s.stage] ?? s.stage}</span>: <strong>{STATE_TEXT[s.state]}</strong>
          {s.errorCode && <span> ({s.errorCode})</span>}
          {s.failedShots.length > 0 && (
            <ul>
              {s.failedShots.map((f) => (
                <li key={`${f.shotId}-${f.errorCode}`}>
                  Shot {f.shotId}: {f.errorCode}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

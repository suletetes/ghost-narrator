import { formatTimestamp } from "@ghost-narrator/core";
import { BUNDLE_LABEL } from "./fixture-bundle";
import { exportApprovedVtt, placementFor } from "./review";
import type { ReviewState } from "./review";

/**
 * JSON sidecar for the review. It carries the fixture label so a downloaded file can never be
 * mistaken for a recorded run.
 */
export function sidecarJson(state: ReviewState): string {
  const cues = state.cues.map((c) => {
    const p = placementFor(state, c.id);
    return {
      id: c.id,
      text: c.text,
      status: c.status,
      anchorMs: c.anchor,
      durationMs: c.duration,
      placement: p,
    };
  });
  return JSON.stringify(
    {
      label: BUNDLE_LABEL,
      title: state.bundle.title,
      cues,
      decisions: state.decisions,
    },
    null,
    2,
  );
}

export function vtt(state: ReviewState): string {
  return exportApprovedVtt(state).vtt;
}

export interface AuditRow {
  id: string;
  at: string;
  actor: string;
  action: string;
  cueId: string;
  from: string;
  to: string;
  note: string;
}

const ACTION_LABEL: Record<string, string> = {
  approve: "Approve cue",
  reject: "Reject cue",
  edit: "Edit cue",
  extend: "Extend cue",
  restore: "Restore cue",
};

/** Newest last, as the decisions were made. */
export function auditRows(state: ReviewState): AuditRow[] {
  return state.decisions.map((d) => ({
    id: d.id,
    at: d.at,
    actor: d.actor,
    action: ACTION_LABEL[d.action] ?? d.action,
    cueId: d.cueId,
    from: d.from,
    to: d.to,
    note: d.note ?? (d.previousText ? `Was: ${d.previousText}` : ""),
  }));
}

export function auditCsv(rows: AuditRow[]): string {
  // Neutralise spreadsheet formulas: cells starting with = + - @ (or tab/CR) get a leading quote.
  const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
  const esc = (v: string) => `"${safe(v).replace(/"/g, '""')}"`;
  const head = ["id", "at", "actor", "action", "cue", "from", "to", "note"];
  const lines = rows.map((r) =>
    [r.id, r.at, r.actor, r.action, r.cueId, r.from, r.to, r.note].map(esc).join(","),
  );
  return [head.join(","), ...lines].join("\n");
}

export function describeTime(ms: number): string {
  return formatTimestamp(ms);
}

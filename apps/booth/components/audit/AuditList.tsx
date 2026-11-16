"use client";

import { useEffect, useState } from "react";

interface AuditEntry {
  id: string;
  cueId: string;
  action: string;
  actor: string;
  at: string;
  from?: string;
  to?: string;
  note?: string;
  previousText?: string;
}

/**
 * The decision history, in order. Each row shows the actor, the action, the status change and the
 * time (AC-AUD-1). Reject notes and previous text appear only when the server sends them.
 */
export function AuditList({ projectId }: { projectId: string }) {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/audit`, { cache: "no-store" });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as {
            error?: { code?: string; message?: string };
          } | null;
          const text = body?.error?.code
            ? `${body.error.code}: ${body.error.message ?? ""}`
            : `Request failed with status ${res.status}.`;
          if (!cancelled) setError(text);
          return;
        }
        const body = (await res.json()) as { decisions: AuditEntry[] };
        if (!cancelled) setEntries(body.decisions);
      } catch {
        if (!cancelled) setError("The audit log could not be loaded. Check the connection.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  return (
    <div className="gn-stack">
      <div className="gn-xp-head gn-row" style={{ justifyContent: "space-between" }}>
        <h1 className="gn-headline" style={{ margin: 0 }}>
          Audit log
        </h1>
        <a
          href={`/api/projects/${projectId}/audit?format=json`}
          download={`audit-log-${projectId}.json`}
          className="gn-button gn-button--sm"
        >
          Download the audit log as JSON
        </a>
      </div>
      <p className="gn-hint" style={{ margin: 0 }}>
        Every decision on every cue, in the order it was recorded. Entries are never edited or
        removed.
      </p>
      {entries === null && !error && <p>Loading the audit log.</p>}
      {error && <p role="alert">{error}</p>}
      {entries !== null && entries.length === 0 && <p>No decisions recorded yet.</p>}
      {entries !== null && entries.length > 0 && (
        <div className="gn-table-container">
          <table className="gn-table">
            <caption className="gn-visually-hidden">Decisions in the order recorded</caption>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Cue</th>
                <th scope="col">Action</th>
                <th scope="col">Status change</th>
                <th scope="col">Actor</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="gn-mono">
                    <time dateTime={e.at}>{e.at.replace("T", " ").slice(0, 19)} UTC</time>
                  </td>
                  <td className="gn-mono">{e.cueId}</td>
                  <td>
                    <span className="gn-tag">{e.action}</span>
                  </td>
                  <td>{e.from && e.to ? `${e.from} to ${e.to}` : "Flag, status unchanged"}</td>
                  <td className="gn-mono">{e.actor}</td>
                  <td>{e.note ?? (e.previousText ? "Text changed" : "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

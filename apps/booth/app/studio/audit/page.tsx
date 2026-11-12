"use client";

import { useState } from "react";

interface AuditRecord {
  id: string;
  time: string;
  actor: string;
  action: string;
  cueId: string;
  from: string;
  to: string;
}

const SAMPLE_LOG: AuditRecord[] = [
  {
    id: "log-1",
    time: "2026-11-12 14:32:05 WAT",
    actor: "describer:local",
    action: "Approve cue",
    cueId: "c1",
    from: "draft",
    to: "approved",
  },
  {
    id: "log-2",
    time: "2026-11-12 14:32:18 WAT",
    actor: "describer:local",
    action: "Approve cue",
    cueId: "c2",
    from: "draft",
    to: "approved",
  },
  {
    id: "log-3",
    time: "2026-11-12 14:32:45 WAT",
    actor: "describer:local",
    action: "Reject cue",
    cueId: "c6",
    from: "draft",
    to: "rejected",
  },
  {
    id: "log-4",
    time: "2026-11-12 14:33:10 WAT",
    actor: "describer:local",
    action: "Extend cue",
    cueId: "c4",
    from: "approved",
    to: "extended",
  },
];

export default function AuditLogPage() {
  const [logs] = useState<AuditRecord[]>(SAMPLE_LOG);

  return (
    <div className="gn-main" style={{ maxWidth: "960px" }}>
      <div style={{ marginBottom: "var(--gn-space-6)" }}>
        <a href="/studio" className="gn-link" style={{ marginBottom: "var(--gn-space-2)" }}>
          &larr; Back to Studio
        </a>
        <h1 className="gn-headline" style={{ margin: "var(--gn-space-2) 0 0" }}>
          Decision audit log
        </h1>
        <p className="gn-lede">
          Immutable, timestamped record of every human decision made on this clip.
        </p>
      </div>

      <div className="gn-table-container">
        <table className="gn-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Cue</th>
              <th>From</th>
              <th>To</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((record) => (
              <tr key={record.id}>
                <td className="gn-mono" style={{ fontSize: "12px", color: "var(--gn-text-secondary)" }}>
                  {record.time}
                </td>
                <td className="gn-mono" style={{ fontSize: "12px" }}>
                  {record.actor}
                </td>
                <td>
                  <span style={{ fontWeight: 600 }}>{record.action}</span>
                </td>
                <td className="gn-mono" style={{ color: "var(--gn-accent)" }}>
                  {record.cueId}
                </td>
                <td>
                  <span className={`gn-badge gn-badge--${record.from}`}>
                    {record.from}
                  </span>
                </td>
                <td>
                  <span className={`gn-badge gn-badge--${record.to}`}>
                    {record.to}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="gn-hint" style={{ marginTop: "var(--gn-space-4)" }}>
        Audit entries are permanent. Reversing an approval or rejection writes a new record rather than deleting an older one.
      </p>
    </div>
  );
}

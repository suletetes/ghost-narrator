"use client";

import { useEffect, useState } from "react";
import { notify } from "../../../src/announce";
import { downloadText } from "../../../src/download";
import { auditCsv, auditRows } from "../../../src/exports";
import { FIXTURE_BUNDLE } from "../../../src/fixture-bundle";
import { initialReview } from "../../../src/review";
import type { ReviewState } from "../../../src/review";
import { STUDIO_SESSION_KEY, loadSession } from "../../../src/session";
import { browserStore } from "../../../src/storage";

export default function AuditLogPage() {
  const [review, setReview] = useState<ReviewState>(() => initialReview(FIXTURE_BUNDLE));
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    setReview(loadSession(browserStore(), STUDIO_SESSION_KEY, FIXTURE_BUNDLE));
  }, []);

  const rows = auditRows(review);
  const shown = rows.filter((r) => filter === "all" || r.to === filter);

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
          Every human decision made on this clip in this browser, in the order it happened.
        </p>
        <p className="gn-hint" role="note">
          {FIXTURE_BUNDLE.label}. Entries come from your own decisions in the Studio. Nothing here
          is invented.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="gn-panel gn-stack">
          <strong>No decisions yet</strong>
          <p style={{ margin: 0 }}>Approve, reject or edit a cue and it will appear here.</p>
          <a
            href="/studio"
            className="gn-button gn-button--primary"
            style={{ alignSelf: "flex-start" }}
          >
            Go to the Studio
          </a>
        </div>
      ) : (
        <>
          <div className="gn-row" style={{ marginBottom: "var(--gn-space-3)" }}>
            <label className="gn-label" htmlFor="audit-filter">
              Result
            </label>
            <select
              id="audit-filter"
              className="gn-select"
              style={{ maxWidth: "180px" }}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All ({rows.length})</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="draft">Draft</option>
              <option value="extended">Extended</option>
            </select>
            <button
              type="button"
              className="gn-button gn-button--sm"
              onClick={() => {
                downloadText("audit-log.csv", auditCsv(rows), "text/csv");
                notify("audit-log.csv downloaded.");
              }}
            >
              Download CSV
            </button>
            <span role="status" className="gn-hint">
              Showing {shown.length} of {rows.length}
            </span>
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
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((record) => (
                  <tr key={record.id}>
                    <td
                      className="gn-mono"
                      style={{ fontSize: "12px", color: "var(--gn-text-secondary)" }}
                    >
                      {record.at}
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
                      <span className={`gn-badge gn-badge--${record.from}`}>{record.from}</span>
                    </td>
                    <td>
                      <span className={`gn-badge gn-badge--${record.to}`}>{record.to}</span>
                    </td>
                    <td style={{ fontSize: "13px", overflowWrap: "anywhere" }}>{record.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="gn-hint" style={{ marginTop: "var(--gn-space-4)" }}>
        The log only grows. Reversing an approval or rejection writes a new record instead of
        deleting an older one. Clearing device data in Settings removes this browser&apos;s log.
      </p>
    </div>
  );
}

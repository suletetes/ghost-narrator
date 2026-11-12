"use client";

import { useState } from "react";
import { FIXTURE_BUNDLE } from "../../../src/fixture-bundle";
import { exportApprovedVtt, initialReview, reviewSummary } from "../../../src/review";

export default function ExportPage() {
  const [review] = useState(() => initialReview(FIXTURE_BUNDLE));
  const [showMixModal, setShowMixModal] = useState(false);

  const summary = reviewSummary(review);
  const out = exportApprovedVtt(review);

  function downloadVtt() {
    const url = URL.createObjectURL(new Blob([out.vtt], { type: "text/vtt" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "descriptions.vtt";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="gn-main" style={{ maxWidth: "880px" }}>
      <div style={{ marginBottom: "var(--gn-space-6)" }}>
        <a href="/studio" className="gn-link" style={{ marginBottom: "var(--gn-space-2)" }}>
          &larr; Back to Studio
        </a>
        <h1 className="gn-headline" style={{ margin: "var(--gn-space-2) 0 0" }}>
          Export
        </h1>
        <p className="gn-lede">
          Export approved, scheduled audio description tracks and mixed audio files.
        </p>
        <p className="gn-mono" style={{ fontSize: "13px", color: "var(--gn-text-secondary)" }}>
          {summary.approved} Placed, 0 Extended, {summary.unplaced} Unplaced, {summary.rejected}{" "}
          Rejected, {summary.draft} Draft
        </p>
      </div>

      {/* Blocked notice if unplaced > 0 */}
      {summary.unplaced > 0 && (
        <div
          className="gn-panel"
          style={{
            borderColor: "var(--gn-danger)",
            background: "var(--gn-danger-bg)",
            marginBottom: "var(--gn-space-6)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
          role="alert"
        >
          <div>
            <strong style={{ color: "var(--gn-danger)", display: "block" }}>Export blocked</strong>
            <span style={{ fontSize: "14px" }}>
              Export is blocked until {summary.unplaced}{" "}
              {summary.unplaced === 1 ? "cue is" : "cues are"} placed.
            </span>
          </div>
          <a href="/studio" className="gn-button gn-button--sm">
            Resolve in Studio
          </a>
        </div>
      )}

      {/* Deliverables Rows */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--gn-space-4)",
          marginBottom: "var(--gn-space-8)",
        }}
      >
        {/* Deliverable 1: WebVTT */}
        <div
          className="gn-panel"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "var(--gn-space-4)",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--gn-space-2)" }}>
              <h2 style={{ fontSize: "16px", margin: 0, fontWeight: 600 }}>
                WebVTT description track (.vtt)
              </h2>
              <span className="gn-badge gn-badge--approved">Standard</span>
            </div>
            <p style={{ margin: "4px 0 0", color: "var(--gn-text-secondary)", fontSize: "14px" }}>
              Standard text track with cue windows matching detected dialogue gaps.
            </p>
          </div>
          <button
            type="button"
            className="gn-button gn-button--primary"
            disabled={summary.unplaced > 0}
            onClick={downloadVtt}
          >
            Export WebVTT
          </button>
        </div>

        {/* Deliverable 2: Sidecar JSON */}
        <div
          className="gn-panel"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "var(--gn-space-4)",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--gn-space-2)" }}>
              <h2 style={{ fontSize: "16px", margin: 0, fontWeight: 600 }}>
                Extended sidecar metadata (.json)
              </h2>
              <span className="gn-badge gn-badge--extended">Extended cues</span>
            </div>
            <p style={{ margin: "4px 0 0", color: "var(--gn-text-secondary)", fontSize: "14px" }}>
              Contains video pause timestamps and durations for extended audio description playback.
            </p>
          </div>
          <button type="button" className="gn-button">
            Download sidecar JSON
          </button>
        </div>

        {/* Deliverable 3: Rendered Audio Mix */}
        <div
          className="gn-panel"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "var(--gn-space-4)",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--gn-space-2)" }}>
              <h2 style={{ fontSize: "16px", margin: 0, fontWeight: 600 }}>
                Audio mix (.m4a / .wav)
              </h2>
              <span className="gn-tag">Polly Neural</span>
            </div>
            <p style={{ margin: "4px 0 0", color: "var(--gn-text-secondary)", fontSize: "14px" }}>
              Synthesized description voices rendered over the film soundtrack.
            </p>
          </div>
          <button type="button" className="gn-button" onClick={() => setShowMixModal(true)}>
            Render audio mix
          </button>
        </div>
      </div>

      {/* Sharing note (Journey 11 & acceptance checklist) */}
      <div className="gn-card" style={{ marginBottom: "var(--gn-space-8)" }}>
        <h3
          className="gn-mono"
          style={{
            fontSize: "11px",
            textTransform: "uppercase",
            color: "var(--gn-text-secondary)",
            margin: "0 0 var(--gn-space-2)",
          }}
        >
          Sharing note
        </h3>
        <p
          style={{
            margin: 0,
            fontSize: "14px",
            lineHeight: "1.5",
            color: "var(--gn-text-secondary)",
          }}
        >
          Projects are private to this session. To share the result, download the files.
        </p>
      </div>

      {/* Browser Support Explainer (W3C technique H96) */}
      <div className="gn-card" style={{ marginBottom: "var(--gn-space-8)" }}>
        <h3
          className="gn-mono"
          style={{
            fontSize: "11px",
            textTransform: "uppercase",
            color: "var(--gn-text-secondary)",
            margin: "0 0 var(--gn-space-2)",
          }}
        >
          Browser playback note
        </h3>
        <p
          style={{
            margin: 0,
            fontSize: "14px",
            lineHeight: "1.5",
            color: "var(--gn-text-secondary)",
          }}
        >
          Standard HTML5 video elements do not natively synthesize audio from WebVTT description
          tracks (W3C technique H96). For client playback, use the Booth Studio player or include an
          audio mix track.
        </p>
      </div>

      {/* WebVTT Preview Block */}
      <div>
        <h3 className="gn-headline" style={{ fontSize: "16px" }}>
          WebVTT output preview
        </h3>
        <pre className="gn-pre gn-mono" style={{ maxHeight: "280px" }}>
          {out.vtt}
        </pre>
      </div>

      {/* Render Audio Mix Confirmation Dialog */}
      {showMixModal && (
        <div
          className="gn-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mix-modal-title"
        >
          <div className="gn-dialog">
            <h2 id="mix-modal-title" className="gn-headline">
              Create the audio mix
            </h2>
            <p style={{ fontSize: "14px", color: "var(--gn-text-secondary)", lineHeight: "1.5" }}>
              This renders the original film audio with the descriptions mixed in. Duration: 2 min
              14 s. Uses AWS Polly Neural.
            </p>
            <div className="gn-card" style={{ margin: "var(--gn-space-4) 0", fontSize: "13px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }} className="gn-mono">
                <span>Estimated cost:</span>
                <span>$0.003 (Assumption, see docs/COST.md)</span>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--gn-space-3)" }}>
              <button type="button" className="gn-button" onClick={() => setShowMixModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="gn-button gn-button--primary"
                onClick={() => {
                  setShowMixModal(false);
                  alert("Audio mix render task submitted.");
                }}
              >
                Create audio mix
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

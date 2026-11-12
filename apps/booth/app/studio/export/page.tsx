"use client";

import { useEffect, useRef, useState } from "react";
import { notify } from "../../../src/announce";
import { sidecarJson } from "../../../src/exports";
import { downloadText } from "../../../src/download";
import { FIXTURE_BUNDLE } from "../../../src/fixture-bundle";
import { exportApprovedVtt, initialReview, reviewSummary } from "../../../src/review";
import type { ReviewState } from "../../../src/review";
import { STUDIO_SESSION_KEY, loadSession } from "../../../src/session";
import { browserStore } from "../../../src/storage";
import { Dialog } from "../../components/dialog";

export default function ExportPage() {
  const [review, setReview] = useState<ReviewState>(() => initialReview(FIXTURE_BUNDLE));
  const [showMixModal, setShowMixModal] = useState(false);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setReview(loadSession(browserStore(), STUDIO_SESSION_KEY, FIXTURE_BUNDLE));
  }, []);

  const summary = reviewSummary(review);
  const out = exportApprovedVtt(review);
  const extended = review.cues.filter((c) => c.status === "extended").length;

  function downloadVtt() {
    downloadText("descriptions.vtt", out.vtt, "text/vtt");
    notify(`descriptions.vtt downloaded with ${out.cueCount} cues. Fixture data.`);
  }

  function downloadJson() {
    downloadText("descriptions.sidecar.json", sidecarJson(review), "application/json");
    notify("descriptions.sidecar.json downloaded. Fixture data.");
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
          Download the approved description track. The content is fixture data, not a recorded run.
        </p>
        <p className="gn-mono" style={{ fontSize: "13px", color: "var(--gn-text-secondary)" }}>
          {summary.approved} Approved, {extended} Extended, {summary.unplaced} Unplaced,{" "}
          {summary.rejected} Rejected, {summary.draft} Draft
        </p>
      </div>

      {summary.draft > 0 && (
        <p className="gn-hint" role="note">
          {summary.draft} Draft {summary.draft === 1 ? "cue is" : "cues are"} not in the file. Only
          approved, placed cues are written.
        </p>
      )}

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
              Every cue with its status, placement and the full decision list.
            </p>
          </div>
          <button type="button" className="gn-button" onClick={downloadJson}>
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
              <span className="gn-tag">Planned</span>
            </div>
            <p style={{ margin: "4px 0 0", color: "var(--gn-text-secondary)", fontSize: "14px" }}>
              Synthesized description voices rendered over the film soundtrack.
            </p>
          </div>
          <button type="button" className="gn-button" onClick={() => setShowMixModal(true)}>
            Render audio mix (Planned)
          </button>
        </div>
      </div>

      {/* Sharing note (Journey 11 & acceptance checklist) */}
      <div className="gn-card" style={{ marginBottom: "var(--gn-space-8)" }}>
        <h3
          className="gn-mono"
          style={{
            fontSize: "var(--gn-text-xs)",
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
            fontSize: "var(--gn-text-xs)",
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

      {showMixModal && (
        <Dialog
          title="Audio mix is Planned"
          onClose={() => setShowMixModal(false)}
          initialFocus={cancelRef}
        >
          <p style={{ fontSize: "14px", color: "var(--gn-text-secondary)", lineHeight: "1.5" }}>
            Rendering needs the voice service and the original film audio, and neither is wired to
            this build. No cost was estimated and nothing was submitted. Download the WebVTT file or
            the sidecar JSON instead.
          </p>
          <div className="gn-row" style={{ justifyContent: "flex-end" }}>
            <button
              ref={cancelRef}
              type="button"
              className="gn-button gn-button--primary"
              onClick={() => setShowMixModal(false)}
            >
              Close
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { formatTimestamp } from "@ghost-narrator/core";
import { FIXTURE_BUNDLE } from "../../../src/fixture-bundle";

export default function ListenModePage() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeCueId, setActiveCueId] = useState<string>("c1");
  const [announceText, setAnnounceText] = useState(false);
  const [isExtendedPause, setIsExtendedPause] = useState(false);

  // In Listen mode, only approved and extended cues are played
  const approvedCues = FIXTURE_BUNDLE.cues.filter(
    (c) => c.status === "approved" || c.status === "extended" || c.id === "c1" || c.id === "c2",
  );

  return (
    <div className="gn-main" style={{ maxWidth: "800px" }}>
      {/* Top Banner */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "var(--gn-space-6)",
        }}
      >
        <div>
          <span
            className="gn-tag"
            style={{ color: "var(--gn-accent)", borderColor: "var(--gn-accent)" }}
          >
            Listen mode
          </span>
          <h1 className="gn-headline" style={{ margin: "var(--gn-space-2) 0 0" }}>
            Audio review: {FIXTURE_BUNDLE.title}
          </h1>
        </div>
        <a href="/studio" className="gn-button gn-button--sm">
          Exit Listen mode
        </a>
      </div>

      <p className="gn-lede">
        Listen mode plays the film track with audio descriptions read aloud. Blind and low-vision
        reviewers judge placement and clarity by ear.
      </p>

      {/* Main Big Transport Player */}
      <div
        className="gn-panel"
        style={{
          textAlign: "center",
          padding: "var(--gn-space-8)",
          marginBottom: "var(--gn-space-8)",
        }}
      >
        <div style={{ marginBottom: "var(--gn-space-4)" }}>
          <span
            className="gn-mono"
            style={{ fontSize: "2rem", color: "var(--gn-accent)", fontWeight: 600 }}
          >
            00:00:14:12
          </span>
          <span
            className="gn-mono"
            style={{
              fontSize: "1.25rem",
              color: "var(--gn-text-tertiary)",
              marginLeft: "var(--gn-space-2)",
            }}
          >
            / {formatTimestamp(FIXTURE_BUNDLE.durationMs)}
          </span>
        </div>

        {/* Extended pause banner if playing extended cue */}
        {isExtendedPause && (
          <div
            className="gn-card"
            style={{
              display: "inline-block",
              background: "var(--gn-extended-bg)",
              borderColor: "var(--gn-extended)",
              color: "var(--gn-extended)",
              padding: "4px 12px",
              marginBottom: "var(--gn-space-4)",
              fontWeight: 600,
            }}
          >
            Paused for 2.4 s
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "var(--gn-space-4)",
            alignItems: "center",
            marginBottom: "var(--gn-space-6)",
            flexWrap: "wrap",
          }}
        >
          <button type="button" className="gn-button gn-button--lg" onClick={() => {}}>
            <span>Back 5s</span>
            <span className="gn-kbd">J</span>
          </button>
          <button
            type="button"
            className="gn-button gn-button--primary gn-button--lg"
            style={{ minWidth: "150px" }}
            onClick={() => setIsPlaying(!isPlaying)}
          >
            <span>{isPlaying ? "Pause" : "Play"}</span>
            <span className="gn-kbd">Space</span>
          </button>
          <button type="button" className="gn-button gn-button--lg" onClick={() => {}}>
            <span>Forward 5s</span>
            <span className="gn-kbd">L</span>
          </button>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "var(--gn-space-2)",
            fontSize: "14px",
            color: "var(--gn-text-secondary)",
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--gn-space-2)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={announceText}
              onChange={(e) => setAnnounceText(e.target.checked)}
            />
            Announce cues as text to screen reader
          </label>
          <p className="gn-hint" style={{ margin: 0 }}>
            Audio starts only after a press. Press Play to start audio playback.
          </p>
        </div>
      </div>

      {/* Spoken Transcript List */}
      <div>
        <h2 className="gn-headline">Description transcript</h2>
        <div className="gn-table-container">
          <table className="gn-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Spoken cue</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {approvedCues.map((cue) => (
                <tr
                  key={cue.id}
                  style={{
                    background: cue.id === activeCueId ? "var(--gn-surface-3)" : undefined,
                    cursor: "pointer",
                  }}
                  onClick={() => {
                    setActiveCueId(cue.id);
                    if (cue.status === "extended") setIsExtendedPause(true);
                    else setIsExtendedPause(false);
                  }}
                >
                  <td className="gn-mono" style={{ width: "120px" }}>
                    {formatTimestamp(cue.anchor)}
                  </td>
                  <td style={{ fontSize: "15px", lineHeight: "1.4" }}>{cue.text}</td>
                  <td style={{ width: "100px" }}>
                    <span
                      className={`gn-badge gn-badge--${cue.status === "extended" ? "extended" : "approved"}`}
                    >
                      {cue.status === "extended" ? "Extended" : "Approved"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

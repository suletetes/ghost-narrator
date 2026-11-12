"use client";

import { useEffect, useRef, useState } from "react";
import { formatTimestamp } from "@ghost-narrator/core";
import { announce, notify } from "../../../src/announce";
import { FIXTURE_BUNDLE } from "../../../src/fixture-bundle";
import { clampTime, cuesStartingBetween, currentCue, listenCues } from "../../../src/listen";
import { initialReview } from "../../../src/review";
import type { ReviewState } from "../../../src/review";
import { STUDIO_SESSION_KEY, loadSession } from "../../../src/session";
import { browserStore } from "../../../src/storage";

const TICK_MS = 100;
const JUMP_MS = 5000;

export default function ListenModePage() {
  const [review, setReview] = useState<ReviewState>(() => initialReview(FIXTURE_BUNDLE));
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeMs, setTimeMs] = useState(0);
  const [speak, setSpeak] = useState(true);
  const [announceText, setAnnounceText] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    setReview(loadSession(browserStore(), STUDIO_SESSION_KEY, FIXTURE_BUNDLE));
  }, []);

  const cues = listenCues(review);
  const duration = FIXTURE_BUNDLE.durationMs;
  const active = currentCue(cues, timeMs);
  // Read after mount so the server and first client render agree (React hydration #418).
  const [canSpeak, setCanSpeak] = useState(false);
  useEffect(() => {
    setCanSpeak("speechSynthesis" in window);
  }, []);

  // The playhead is a simulated clock. There is no film audio in this build.
  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setTimeMs((t) => {
        const next = clampTime(t + TICK_MS, duration);
        if (next >= duration) setIsPlaying(false);
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [isPlaying, duration]);

  // Speak or announce each cue as the playhead passes its start.
  useEffect(() => {
    const started = cuesStartingBetween(cues, last.current, timeMs);
    last.current = timeMs;
    if (!isPlaying) return;
    for (const c of started) {
      if (announceText) announce(c.text);
      if (speak && canSpeak) window.speechSynthesis.speak(new SpeechSynthesisUtterance(c.text));
    }
    // cues is derived from review, which only changes on load.
  }, [timeMs]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function seek(delta: number) {
    const next = clampTime(timeMs + delta, duration);
    last.current = next;
    window.speechSynthesis?.cancel();
    setTimeMs(next);
    announce(`At ${formatTimestamp(next)}.`);
  }

  function toggle() {
    if (!isPlaying && timeMs >= duration) {
      last.current = 0;
      setTimeMs(0);
    }
    if (isPlaying) window.speechSynthesis?.cancel();
    setIsPlaying((p) => !p);
    announce(isPlaying ? "Paused." : "Playing.");
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === " " || k === "k") {
      e.preventDefault();
      toggle();
    } else if (k === "j") {
      e.preventDefault();
      seek(-JUMP_MS);
    } else if (k === "l") {
      e.preventDefault();
      seek(JUMP_MS);
    }
  }

  return (
    <div className="gn-main" style={{ maxWidth: "800px" }} onKeyDown={onKeyDown}>
      <div
        className="gn-row"
        style={{ justifyContent: "space-between", marginBottom: "var(--gn-space-4)" }}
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
        Listen mode plays the approved descriptions in time order so you can judge placement and
        clarity by ear.
      </p>
      <p className="gn-hint" role="note">
        {FIXTURE_BUNDLE.label}. There is no film audio in this build. The clock is simulated and the
        voice is your browser&apos;s own voice, not the production voice.
      </p>

      <div
        className="gn-panel"
        style={{
          textAlign: "center",
          padding: "var(--gn-space-6)",
          margin: "var(--gn-space-4) 0 var(--gn-space-6)",
        }}
      >
        <div style={{ marginBottom: "var(--gn-space-4)" }} role="timer" aria-label="Playhead">
          <span
            className="gn-mono"
            style={{ fontSize: "2rem", color: "var(--gn-accent)", fontWeight: 600 }}
          >
            {formatTimestamp(timeMs)}
          </span>
          <span
            className="gn-mono"
            style={{
              fontSize: "1.25rem",
              color: "var(--gn-text-tertiary)",
              marginLeft: "var(--gn-space-2)",
            }}
          >
            / {formatTimestamp(duration)}
          </span>
        </div>

        {active && active.pauseMs > 0 && timeMs < active.startMs + active.pauseMs && (
          <div
            className="gn-card"
            style={{
              display: "inline-block",
              borderColor: "var(--gn-extended)",
              color: "var(--gn-extended)",
              padding: "4px 12px",
              marginBottom: "var(--gn-space-4)",
              fontWeight: 600,
            }}
          >
            Film paused for {(active.pauseMs / 1000).toFixed(1)} s
          </div>
        )}

        <input
          type="range"
          className="gn-input"
          min={0}
          max={duration}
          step={TICK_MS}
          value={timeMs}
          aria-label="Position"
          aria-valuetext={formatTimestamp(timeMs)}
          onChange={(e) => {
            last.current = Number(e.target.value);
            setTimeMs(Number(e.target.value));
          }}
          style={{ width: "100%", marginBottom: "var(--gn-space-4)", padding: 0 }}
        />

        <div
          className="gn-row"
          style={{ justifyContent: "center", marginBottom: "var(--gn-space-4)" }}
        >
          <button type="button" className="gn-button gn-button--lg" onClick={() => seek(-JUMP_MS)}>
            <span>Back 5s</span>
            <span className="gn-kbd">J</span>
          </button>
          <button
            type="button"
            className="gn-button gn-button--primary gn-button--lg"
            style={{ minWidth: "150px" }}
            onClick={toggle}
          >
            <span>{isPlaying ? "Pause" : "Play"}</span>
            <span className="gn-kbd">Space</span>
          </button>
          <button type="button" className="gn-button gn-button--lg" onClick={() => seek(JUMP_MS)}>
            <span>Forward 5s</span>
            <span className="gn-kbd">L</span>
          </button>
        </div>

        <div
          className="gn-stack"
          style={{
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
              minHeight: "var(--gn-target-min)",
            }}
          >
            <input
              type="checkbox"
              checked={speak}
              disabled={!canSpeak}
              onChange={(e) => setSpeak(e.target.checked)}
            />
            Speak cues with the browser voice{canSpeak ? "" : " (not available here)"}
          </label>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--gn-space-2)",
              minHeight: "var(--gn-target-min)",
            }}
          >
            <input
              type="checkbox"
              checked={announceText}
              onChange={(e) => {
                setAnnounceText(e.target.checked);
                notify(`Cue text announcements ${e.target.checked ? "on" : "off"}.`);
              }}
            />
            Announce cues as text to screen reader
          </label>
          <p className="gn-hint" style={{ margin: 0 }}>
            Audio starts only after a press.
          </p>
        </div>
      </div>

      <h2 className="gn-headline">Description transcript</h2>
      {cues.length === 0 ? (
        <div className="gn-panel gn-stack">
          <strong>Nothing to play yet</strong>
          <p style={{ margin: 0 }}>
            Listen mode plays approved cues only. Approve cues in the Studio first.
          </p>
          <a
            href="/studio"
            className="gn-button gn-button--primary"
            style={{ alignSelf: "flex-start" }}
          >
            Go to the Studio
          </a>
        </div>
      ) : (
        <div className="gn-table-container">
          <table className="gn-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Spoken cue</th>
                <th>Status</th>
                <th>
                  <span className="gn-visually-hidden">Jump</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {cues.map((cue) => (
                <tr
                  key={cue.id}
                  style={{ background: cue.id === active?.id ? "var(--gn-surface-3)" : undefined }}
                >
                  <td className="gn-mono" style={{ width: "120px" }}>
                    {formatTimestamp(cue.startMs)}
                  </td>
                  <td style={{ fontSize: "15px", lineHeight: "1.4" }}>{cue.text}</td>
                  <td style={{ width: "100px" }}>
                    <span className={`gn-badge gn-badge--${cue.status}`}>
                      {cue.status === "extended" ? "Extended" : "Approved"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="gn-button gn-button--sm"
                      onClick={() => {
                        last.current = Math.max(0, cue.startMs - 1);
                        setTimeMs(Math.max(0, cue.startMs - 1));
                        window.speechSynthesis?.cancel();
                        announce(`Jumped to cue ${cue.id}.`);
                      }}
                    >
                      Jump to
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { formatTimestamp } from "@ghost-narrator/core";
import type { CueStatus, DecisionAction } from "@ghost-narrator/core";
import { announce } from "../../src/announce";
import type { StoredBundle } from "../../src/fixture-bundle";
import {
  applyDecision,
  exportApprovedVtt,
  initialReview,
  keyToAction,
  placementFor,
  reviewSummary,
} from "../../src/review";
import type { Placement, ReviewState } from "../../src/review";

const STATUS_LABEL: Record<CueStatus, string> = {
  draft: "Draft",
  approved: "Approved",
  rejected: "Rejected",
  extended: "Extended",
};

const DONE_VERB: Partial<Record<DecisionAction, string>> = {
  approve: "approved",
  reject: "rejected",
  restore: "restored to Draft",
};

const REASON_TEXT: Record<string, string> = {
  "no-gap": "No gap near this shot is long enough for the cue.",
  "outside-tolerance": "The nearest gap is more than the allowed distance from the shot.",
  "order-conflict": "Placing this cue would put it after a cue from a later shot.",
  "pause-budget": "The pause would be longer than the limit for one pause or for the project.",
};

function describePlacement(p: Placement): string {
  switch (p.kind) {
    case "placed":
      return `Placed ${formatTimestamp(p.start)} to ${formatTimestamp(p.end)}`;
    case "paused":
      return `Pause at ${formatTimestamp(p.at)} for ${formatTimestamp(p.duration)}`;
    case "unplaced":
      return `Unplaced: ${REASON_TEXT[p.reason] ?? p.reason}`;
    default:
      return "Not scheduled until approved";
  }
}

function isTextField(target: EventTarget): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
}

export function Studio({ bundle, isDemo = false }: { bundle: StoredBundle; isDemo?: boolean }) {
  const [review, setReview] = useState<ReviewState>(() => initialReview(bundle));
  const [selectedId, setSelectedId] = useState<string>(bundle.cues[0]?.id ?? "");
  const [filter, setFilter] = useState<string>("all");
  const [singleKeys, setSingleKeys] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(36000); // 00:00:36:00
  const [error, setError] = useState("");
  const [showKeyboardMap, setShowKeyboardMap] = useState(false);
  const [showTimelineList, setShowTimelineList] = useState(false);
  const [isEditingText, setIsEditingText] = useState(false);
  const [editedText, setEditedText] = useState("");
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastDecisionTime = useRef<number>(0);

  const summary = reviewSummary(review);
  const selected = review.cues.find((c) => c.id === selectedId);

  // Filtered cues
  const visibleCues = review.cues.filter((c) => {
    if (filter === "all") return true;
    if (filter === "unplaced") {
      const p = placementFor(review, c.id);
      return p.kind === "unplaced";
    }
    return c.status === filter;
  });

  function decide(action: DecisionAction, cueId: string) {
    const now = Date.now();
    if (now - lastDecisionTime.current < 400) return;
    lastDecisionTime.current = now;

    const result = applyDecision(review, cueId, action, new Date().toISOString());
    if (!result.ok) {
      setError(result.error.message);
      announce(`Not done. ${result.error.message}`);
      return;
    }
    setError("");
    setReview(result.value);
    const extra = action === "reject" ? " Restoring returns the cue to Draft." : "";
    announce(`Cue ${cueId} ${DONE_VERB[action] ?? action}.${extra}`);
  }

  function move(delta: number) {
    const i = review.cues.findIndex((c) => c.id === selectedId);
    const next = review.cues[Math.min(Math.max(i + delta, 0), review.cues.length - 1)];
    if (!next) return;
    setSelectedId(next.id);
    rowRefs.current[next.id]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (isTextField(e.target)) return;

    if (e.key === "?") {
      e.preventDefault();
      setShowKeyboardMap((prev) => !prev);
      return;
    }
    if (e.key === "Escape") {
      setShowKeyboardMap(false);
      setIsEditingText(false);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(e.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (e.key === " " || e.key.toLowerCase() === "k") {
      e.preventDefault();
      setIsPlaying((prev) => !prev);
      return;
    }
    if (e.key.toLowerCase() === "j") {
      e.preventDefault();
      setCurrentTimeMs((t) => Math.max(0, t - 5000));
      return;
    }
    if (e.key.toLowerCase() === "l") {
      e.preventDefault();
      setCurrentTimeMs((t) => Math.min(bundle.durationMs, t + 5000));
      return;
    }

    if (!selected) return;

    const action = keyToAction(
      {
        key: e.key,
        repeat: e.repeat,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        inTextField: false,
        inCueList: true,
        singleKeyOn: singleKeys,
      },
      selected.status,
    );
    if (action) {
      e.preventDefault();
      decide(action, selected.id);
    }
  }

  return (
    <div
      style={{ display: "flex", flexDirection: "column", height: "100%", flex: 1 }}
      onKeyDown={onKeyDown}
    >
      {/* Summary Bar 40px */}
      <div
        style={{
          height: "40px",
          borderBottom: "var(--gn-hairline) solid var(--gn-border)",
          background: "var(--gn-surface-1)",
          padding: "0 var(--gn-space-4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: "13px",
          flexShrink: 0,
        }}
        aria-live="polite"
        role="status"
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--gn-space-3)" }}>
          <span style={{ fontWeight: 600 }}>{summary.total} cues.</span>
          <span style={{ color: "var(--gn-text-secondary)" }}>
            {summary.approved} Approved · {summary.draft} Draft · {summary.rejected} Rejected
            {summary.unplaced > 0 ? (
              <span
                style={{
                  color: "var(--gn-danger)",
                  fontWeight: 600,
                  marginLeft: "var(--gn-space-2)",
                }}
              >
                · {summary.unplaced} Unplaced (export blocked)
              </span>
            ) : null}
            {summary.readyToExport ? (
              <span
                style={{
                  color: "var(--gn-success)",
                  fontWeight: 600,
                  marginLeft: "var(--gn-space-2)",
                }}
              >
                · Ready to export
              </span>
            ) : null}
          </span>
        </div>

        <div style={{ display: "flex", gap: "var(--gn-space-2)", alignItems: "center" }}>
          <a href="/studio/export" className="gn-button gn-button--primary gn-button--sm">
            Export WebVTT
          </a>
          <button
            type="button"
            className="gn-button gn-button--ghost gn-button--sm"
            onClick={() => setShowKeyboardMap(true)}
          >
            Keys (?)
          </button>
        </div>
      </div>

      {/* Main 3-Pane Editing Suite */}
      <div className="gn-studio-layout">
        {/* LEFT PANE: Cue List */}
        <aside className="gn-studio-pane gn-studio-pane--left" aria-label="Cue list">
          {/* Filter Toolbar */}
          <div
            style={{
              padding: "var(--gn-space-3)",
              borderBottom: "var(--gn-hairline) solid var(--gn-border)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "11px",
                color: "var(--gn-text-tertiary)",
                textTransform: "uppercase",
                marginBottom: "var(--gn-space-2)",
              }}
            >
              <span>Cues</span>
              <span className="gn-mono">
                {visibleCues.length} of {review.cues.length}
              </span>
            </div>
            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
              {["all", "draft", "approved", "rejected", "unplaced"].map((f) => (
                <button
                  key={f}
                  type="button"
                  className="gn-button gn-button--sm"
                  style={{
                    background: filter === f ? "var(--gn-surface-3)" : "transparent",
                    borderColor: filter === f ? "var(--gn-accent)" : "var(--gn-border)",
                    textTransform: "capitalize",
                  }}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Cue Rows */}
          <div style={{ flex: 1, overflowY: "auto" }} role="listbox" aria-label="Cues">
            {visibleCues.map((cue, idx) => {
              const isSelected = cue.id === selectedId;
              const placement = placementFor(review, cue.id);
              const isPlayingNow =
                placement.kind === "placed" &&
                currentTimeMs >= placement.start &&
                currentTimeMs <= placement.end;

              return (
                <div
                  key={cue.id}
                  ref={(el) => {
                    rowRefs.current[cue.id] = el;
                  }}
                  role="option"
                  aria-selected={isSelected}
                  data-selected={isSelected}
                  data-playing={isPlayingNow}
                  tabIndex={isSelected ? 0 : -1}
                  className="gn-cue-row"
                  onClick={() => {
                    setSelectedId(cue.id);
                    setIsEditingText(false);
                  }}
                >
                  <span className="gn-cue-row-index">{idx + 1}</span>
                  <div className="gn-cue-row-content">
                    <p className="gn-cue-row-text">{cue.text}</p>
                    <div className="gn-cue-row-meta">
                      <span>{formatTimestamp(cue.anchor)}</span>
                      <span>·</span>
                      <span>{formatTimestamp(cue.duration)}</span>
                      {isPlayingNow && (
                        <span style={{ color: "var(--gn-accent)", fontWeight: 600 }}>Now</span>
                      )}
                    </div>
                  </div>
                  <div className="gn-cue-row-status">
                    <span className={`gn-badge gn-badge--${cue.status}`}>
                      {STATUS_LABEL[cue.status]}
                    </span>
                    {placement.kind === "unplaced" && (
                      <span className="gn-badge gn-badge--unplaced" style={{ fontSize: "10px" }}>
                        Unplaced
                      </span>
                    )}
                    {placement.kind === "placed" && (
                      <span
                        className="gn-mono"
                        style={{ fontSize: "10px", color: "var(--gn-success)" }}
                      >
                        Placed
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Status */}
          <div
            style={{
              padding: "var(--gn-space-2) var(--gn-space-3)",
              borderTop: "var(--gn-hairline) solid var(--gn-border)",
              fontSize: "11px",
              color: "var(--gn-text-tertiary)",
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>Single-key active: A, R, Space</span>
            <span>Press ? for shortcuts</span>
          </div>
        </aside>

        {/* CENTER PANE: Player & Read-only Timeline */}
        <section className="gn-studio-pane gn-studio-pane--center" aria-label="Player and timeline">
          {/* Video Mockup Frame */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "var(--gn-space-4)",
              position: "relative",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "680px",
                aspectRatio: "16/9",
                background: "#000",
                border: "var(--gn-hairline) solid var(--gn-border-strong)",
                borderRadius: "var(--gn-radius-sm)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                overflow: "hidden",
              }}
            >
              {/* Video Header Strip */}
              <div
                style={{
                  padding: "6px 10px",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "11px",
                  background: "rgba(18,17,16,0.9)",
                  color: "var(--gn-text-secondary)",
                }}
                className="gn-mono"
              >
                <span>{bundle.title} · 24 fps</span>
                <span className="gn-tag">{selected?.shotId ?? "Shot 01"}</span>
              </div>

              {/* Simulated Scene Graphic */}
              <div style={{ textAlign: "center", color: "var(--gn-text-tertiary)" }}>
                <p
                  style={{
                    margin: 0,
                    fontStyle: "italic",
                    fontFamily: "var(--gn-font-display)",
                    fontSize: "1.1rem",
                  }}
                >
                  &ldquo;{selected?.text ?? "No cue selected"}&rdquo;
                </p>
              </div>

              {/* Transport Strip */}
              <div
                style={{
                  padding: "8px 12px",
                  background: "rgba(18,17,16,0.95)",
                  borderTop: "var(--gn-hairline) solid var(--gn-border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", gap: "var(--gn-space-2)", alignItems: "center" }}>
                  <button
                    type="button"
                    className="gn-button gn-button--sm"
                    title="Back 5s (J)"
                    onClick={() => setCurrentTimeMs((t) => Math.max(0, t - 5000))}
                  >
                    -5s
                  </button>
                  <button
                    type="button"
                    className="gn-button gn-button--primary gn-button--sm"
                    title="Play/Pause (Space)"
                    onClick={() => setIsPlaying((p) => !p)}
                  >
                    {isPlaying ? "Pause" : "Play"}
                  </button>
                  <button
                    type="button"
                    className="gn-button gn-button--sm"
                    title="Forward 5s (L)"
                    onClick={() => setCurrentTimeMs((t) => Math.min(bundle.durationMs, t + 5000))}
                  >
                    +5s
                  </button>
                </div>

                <div
                  className="gn-mono"
                  style={{ fontSize: "12px", color: "var(--gn-text-primary)" }}
                >
                  <span style={{ color: "var(--gn-accent)" }}>
                    {formatTimestamp(currentTimeMs)}
                  </span>
                  <span style={{ color: "var(--gn-text-tertiary)", margin: "0 4px" }}>/</span>
                  <span>{formatTimestamp(bundle.durationMs)}</span>
                </div>
              </div>
            </div>

            {/* Current Description Strip below Player */}
            {selected && (
              <div
                style={{
                  marginTop: "var(--gn-space-3)",
                  width: "100%",
                  maxWidth: "680px",
                  background: "var(--gn-surface-1)",
                  border: "var(--gn-hairline) solid var(--gn-border)",
                  borderRadius: "var(--gn-radius-sm)",
                  padding: "var(--gn-space-3)",
                  display: "flex",
                  gap: "var(--gn-space-3)",
                  alignItems: "flex-start",
                }}
              >
                <span
                  className="gn-tag"
                  style={{ color: "var(--gn-accent)", borderColor: "var(--gn-accent)" }}
                >
                  Cue {selected.id}
                </span>
                <p
                  style={{ margin: 0, fontSize: "14px", color: "var(--gn-text-primary)", flex: 1 }}
                >
                  &ldquo;{selected.text}&rdquo;
                </p>
              </div>
            )}
          </div>

          {/* READ-ONLY TIMELINE */}
          <div className="gn-timeline">
            <div className="gn-timeline-ruler">
              <span style={{ textTransform: "uppercase", color: "var(--gn-text-secondary)" }}>
                Timeline
              </span>
              <button
                type="button"
                className="gn-link"
                style={{ fontSize: "11px" }}
                onClick={() => setShowTimelineList((p) => !p)}
              >
                {showTimelineList ? "Hide list" : "Show as list"}
              </button>
            </div>

            {/* 4 Lanes */}
            <div className="gn-timeline-lanes">
              {/* Lane 1: Speech */}
              <div className="gn-timeline-lane">
                <span className="gn-timeline-lane-label">Speech</span>
                {bundle.speech.map((s, i) => {
                  const leftPct = (s.start / bundle.durationMs) * 100;
                  const widthPct = ((s.end - s.start) / bundle.durationMs) * 100;
                  return (
                    <div
                      key={i}
                      className="gn-timeline-block gn-timeline-block--speech"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`Speech: ${formatTimestamp(s.start)} - ${formatTimestamp(s.end)}`}
                    >
                      Dialogue
                    </div>
                  );
                })}
              </div>

              {/* Lane 2: Read-aloud / Titles */}
              <div className="gn-timeline-lane">
                <span className="gn-timeline-lane-label">Titles</span>
                {bundle.readAloud.map((r, i) => {
                  const leftPct = (r.start / bundle.durationMs) * 100;
                  const widthPct = ((r.end - r.start) / bundle.durationMs) * 100;
                  return (
                    <div
                      key={i}
                      className="gn-timeline-block"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        background: "var(--gn-surface-3)",
                      }}
                    >
                      Card
                    </div>
                  );
                })}
              </div>

              {/* Lane 3: Descriptions */}
              <div className="gn-timeline-lane">
                <span className="gn-timeline-lane-label">Cues</span>
                {review.cues.map((c) => {
                  const p = placementFor(review, c.id);
                  if (p.kind !== "placed") return null;
                  const leftPct = (p.start / bundle.durationMs) * 100;
                  const widthPct = ((p.end - p.start) / bundle.durationMs) * 100;
                  return (
                    <div
                      key={c.id}
                      className="gn-timeline-block gn-timeline-block--cue"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        outline: c.id === selectedId ? "2px solid var(--gn-accent)" : undefined,
                      }}
                      title={`${c.id}: ${c.text}`}
                      onClick={() => setSelectedId(c.id)}
                    >
                      Cue {c.id}
                    </div>
                  );
                })}
              </div>

              {/* Lane 4: Pause Lane */}
              <div className="gn-timeline-lane">
                <span className="gn-timeline-lane-label">Pause</span>
              </div>
            </div>

            {/* Timeline Text Equivalent (04b section 12) */}
            <div
              className={showTimelineList ? "gn-panel" : "gn-visually-hidden"}
              style={
                showTimelineList
                  ? { margin: "var(--gn-space-3)", maxHeight: "160px", overflowY: "auto" }
                  : undefined
              }
              role="region"
              aria-label="Timeline events text equivalent"
            >
              <h3
                className="gn-mono"
                style={{
                  fontSize: "11px",
                  textTransform: "uppercase",
                  margin: "0 0 var(--gn-space-2)",
                  color: "var(--gn-text-secondary)",
                }}
              >
                Timeline events
              </h3>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: "var(--gn-space-4)",
                  fontSize: "12px",
                  lineHeight: "1.6",
                }}
              >
                {bundle.speech.map((s, idx) => (
                  <li key={`speech-${idx}`}>
                    Speech, {formatTimestamp(s.start)} to {formatTimestamp(s.end)}
                  </li>
                ))}
                {bundle.readAloud.map((r, idx) => (
                  <li key={`read-${idx}`}>
                    Read aloud, {formatTimestamp(r.start)} to {formatTimestamp(r.end)}
                  </li>
                ))}
                {review.cues.map((c) => {
                  const p = placementFor(review, c.id);
                  let desc = `Cue ${c.id}, ${STATUS_LABEL[c.status]}`;
                  if (p.kind === "placed")
                    desc += `, Placed, ${formatTimestamp(p.start)} to ${formatTimestamp(p.end)}`;
                  else if (p.kind === "unplaced") desc += `, Unplaced, ${p.reason}`;
                  else desc += ", Not scheduled";
                  if (c.id === selectedId) desc += " (Selected)";
                  return <li key={`cue-${c.id}`}>{desc}</li>;
                })}
              </ol>
            </div>
          </div>
        </section>

        {/* RIGHT PANE: Cue Inspector */}
        <aside className="gn-studio-pane gn-studio-pane--right" aria-label="Cue inspector">
          {selected ? (
            <div
              style={{
                padding: "var(--gn-space-4)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--gn-space-4)",
              }}
            >
              {/* Header */}
              <div
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <h2 className="gn-headline" style={{ margin: 0 }}>
                  Cue #{selected.id}
                </h2>
                <span className={`gn-badge gn-badge--${selected.status}`}>
                  {STATUS_LABEL[selected.status]}
                </span>
              </div>

              {/* Editable Cue Textarea */}
              <div className="gn-field">
                <div
                  style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}
                >
                  <label className="gn-label" htmlFor="inspector-cue-text">
                    Cue text
                  </label>
                  <span
                    className="gn-mono"
                    style={{ fontSize: "11px", color: "var(--gn-text-tertiary)" }}
                  >
                    {selected.text.split(/\s+/).length} words
                  </span>
                </div>
                {isEditingText ? (
                  <>
                    <textarea
                      id="inspector-cue-text"
                      className="gn-textarea"
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                    />
                    <div style={{ display: "flex", gap: "var(--gn-space-2)", marginTop: "4px" }}>
                      <button
                        type="button"
                        className="gn-button gn-button--primary gn-button--sm"
                        onClick={() => {
                          const updated = review.cues.map((c) =>
                            c.id === selected.id
                              ? { ...c, text: editedText, status: "draft" as const }
                              : c,
                          );
                          setReview({ ...review, cues: updated });
                          setIsEditingText(false);
                          announce(`Cue ${selected.id} text updated to Draft.`);
                        }}
                      >
                        Save edit
                      </button>
                      <button
                        type="button"
                        className="gn-button gn-button--sm"
                        onClick={() => setIsEditingText(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <p
                    style={{
                      margin: 0,
                      fontSize: "14px",
                      lineHeight: "1.4",
                      background: "var(--gn-surface-2)",
                      padding: "var(--gn-space-3)",
                      borderRadius: "var(--gn-radius-sm)",
                      border: "var(--gn-hairline) solid var(--gn-border)",
                    }}
                  >
                    {selected.text}
                  </p>
                )}
              </div>

              {/* Timing & Placement Facts */}
              <div
                className="gn-card"
                style={{
                  fontSize: "12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--gn-space-2)",
                }}
              >
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                  className="gn-mono"
                >
                  <span style={{ color: "var(--gn-text-secondary)" }}>Anchor:</span>
                  <span>{formatTimestamp(selected.anchor)}</span>
                </div>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                  className="gn-mono"
                >
                  <span style={{ color: "var(--gn-text-secondary)" }}>Duration:</span>
                  <span>{formatTimestamp(selected.duration)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--gn-text-secondary)" }}>Placement:</span>
                  <span style={{ fontWeight: 600 }}>
                    {describePlacement(placementFor(review, selected.id))}
                  </span>
                </div>
              </div>

              {/* Unplaced Resolver (04c section 4.5 & 04d section 19) */}
              {placementFor(review, selected.id).kind === "unplaced" && (
                <div
                  className="gn-panel"
                  style={{
                    borderColor: "var(--gn-danger)",
                    background: "var(--gn-danger-bg)",
                    fontSize: "13px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--gn-space-2)",
                  }}
                >
                  <span style={{ fontWeight: 600, color: "var(--gn-danger)" }}>
                    Unplaced cue resolver
                  </span>
                  <p style={{ margin: 0, color: "var(--gn-text-primary)", lineHeight: "1.4" }}>
                    {describePlacement(placementFor(review, selected.id))}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "var(--gn-space-2)",
                      marginTop: "4px",
                    }}
                  >
                    <button
                      type="button"
                      className="gn-button gn-button--sm"
                      onClick={() => decide("extend", selected.id)}
                    >
                      Extend cue with a pause
                    </button>
                    <button
                      type="button"
                      className="gn-button gn-button--sm"
                      onClick={() => {
                        setEditedText(selected.text);
                        setIsEditingText(true);
                      }}
                    >
                      Edit to shorten text
                    </button>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--gn-space-2)" }}>
                <button
                  type="button"
                  className="gn-button gn-button--primary gn-button--lg"
                  disabled={selected.status !== "draft"}
                  onClick={() => decide("approve", selected.id)}
                >
                  <span>Approve cue</span>
                  <span className="gn-kbd">A</span>
                </button>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "var(--gn-space-2)",
                  }}
                >
                  <button
                    type="button"
                    className="gn-button gn-button--danger"
                    disabled={selected.status === "rejected"}
                    onClick={() => decide("reject", selected.id)}
                  >
                    <span>Reject</span>
                    <span className="gn-kbd">R</span>
                  </button>

                  <button
                    type="button"
                    className="gn-button"
                    onClick={() => {
                      setEditedText(selected.text);
                      setIsEditingText(true);
                    }}
                  >
                    <span>Edit</span>
                    <span className="gn-kbd">E</span>
                  </button>
                </div>

                {selected.status === "rejected" && (
                  <button
                    type="button"
                    className="gn-button"
                    onClick={() => decide("restore", selected.id)}
                  >
                    Restore to Draft (A)
                  </button>
                )}
              </div>

              {error && (
                <div
                  style={{
                    color: "var(--gn-danger)",
                    fontSize: "13px",
                    padding: "8px",
                    background: "var(--gn-danger-bg)",
                    borderRadius: "var(--gn-radius-sm)",
                  }}
                  role="alert"
                >
                  {error}
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: "var(--gn-space-4)", color: "var(--gn-text-secondary)" }}>
              No cue selected.
            </div>
          )}
        </aside>
      </div>

      {/* Keyboard Shortcuts Dialog */}
      {showKeyboardMap && (
        <div
          className="gn-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kbd-map-title"
        >
          <div className="gn-dialog">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "var(--gn-space-4)",
              }}
            >
              <h2 id="kbd-map-title" className="gn-headline" style={{ margin: 0 }}>
                Keyboard shortcuts
              </h2>
              <button
                type="button"
                className="gn-button gn-button--ghost gn-button--sm"
                onClick={() => setShowKeyboardMap(false)}
              >
                Close
              </button>
            </div>
            <table className="gn-table">
              <tbody>
                <tr>
                  <td>
                    <span className="gn-kbd">A</span>
                  </td>
                  <td>Approve cue (or restore rejected cue)</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">R</span>
                  </td>
                  <td>Reject selected cue</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">E</span>
                  </td>
                  <td>Edit cue text</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">Space</span> / <span className="gn-kbd">K</span>
                  </td>
                  <td>Play or pause playback</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">J</span> / <span className="gn-kbd">L</span>
                  </td>
                  <td>Back 5 seconds / Forward 5 seconds</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">Up</span> / <span className="gn-kbd">Down</span>
                  </td>
                  <td>Previous or next cue</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">?</span>
                  </td>
                  <td>Toggle this keyboard map</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

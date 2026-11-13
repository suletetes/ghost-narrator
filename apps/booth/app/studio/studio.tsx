"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { formatTimestamp, measureHash } from "@ghost-narrator/core";
import type { CueStatus, DecisionAction } from "@ghost-narrator/core";
import { announce, notify } from "../../src/announce";
import type { StoredBundle } from "../../src/fixture-bundle";
import {
  REJECT_REASONS,
  applyDecision,
  approveAll,
  approveAllPlan,
  initialReview,
  keyToAction,
  placementFor,
  rejectNote,
  remeasureEstimate,
  reviewSummary,
} from "../../src/review";
import { DEMO_SESSION_KEY, STUDIO_SESSION_KEY, loadSession, saveSession } from "../../src/session";
import { loadSettings } from "../../src/settings";
import { browserStore } from "../../src/storage";
import { Dialog } from "../components/dialog";
import type { Placement, ReviewState } from "../../src/review";

type Pane = "cues" | "player" | "inspect";
const PANE_LABEL: Record<Pane, string> = { cues: "Cues", player: "Player", inspect: "Inspector" };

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
  const [hydrated, setHydrated] = useState(false);
  const [pane, setPane] = useState<Pane>("cues");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectCode, setRejectCode] = useState("");
  const [rejectText, setRejectText] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [approveAllOpen, setApproveAllOpen] = useState(false);
  const sessionKey = isDemo ? DEMO_SESSION_KEY : STUDIO_SESSION_KEY;
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(36000); // 00:00:36:00
  const [error, setError] = useState("");
  const [showKeyboardMap, setShowKeyboardMap] = useState(false);
  const [showTimelineList, setShowTimelineList] = useState(false);
  const [isEditingText, setIsEditingText] = useState(false);
  const [editedText, setEditedText] = useState("");
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastDecisionTime = useRef<number>(0);

  // Load saved settings and the saved review after the first render, so the server and
  // browser render the same markup.
  useEffect(() => {
    const store = browserStore();
    setSingleKeys(loadSettings(store).singleKeyShortcuts);
    setReview(loadSession(store, sessionKey, bundle));
    setHydrated(true);
  }, [bundle, sessionKey]);

  useEffect(() => {
    if (hydrated) saveSession(browserStore(), sessionKey, review);
  }, [review, hydrated, sessionKey]);

  const dialogOpen = rejectOpen || approveAllOpen || showKeyboardMap;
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

  function decide(
    action: DecisionAction,
    cueId: string,
    options: { note?: string; newText?: string } = {},
  ): boolean {
    const now = Date.now();
    if (now - lastDecisionTime.current < 400) return false;
    lastDecisionTime.current = now;

    const result = applyDecision(review, cueId, action, new Date().toISOString(), options);
    if (!result.ok) {
      setError(result.error.message);
      announce(`Not done. ${result.error.message}`);
      return false;
    }
    setError("");
    setReview(result.value);
    const extra = action === "reject" ? " Restoring returns the cue to Draft." : "";
    notify(`Cue ${cueId} ${DONE_VERB[action] ?? action}.${extra}`);
    return true;
  }

  function startEdit() {
    if (!selected) return;
    setEditedText(selected.text);
    setIsEditingText(true);
    setPane("inspect");
  }

  function openReject() {
    if (!selected || selected.status === "rejected") return;
    setRejectCode("");
    setRejectText("");
    setRejectError("");
    setRejectOpen(true);
  }

  function confirmReject() {
    if (!selected) return;
    const note = rejectNote(rejectCode, rejectText);
    if (!note.ok) {
      setRejectError(note.error.message);
      return;
    }
    // The audit log keeps the reason, so a rejection is never silent.
    lastDecisionTime.current = 0;
    if (decide("reject", selected.id, { note: note.value })) setRejectOpen(false);
  }

  function runApproveAll() {
    const next = approveAll(review, new Date().toISOString());
    const n = next.decisions.length - review.decisions.length;
    setReview(next);
    setApproveAllOpen(false);
    notify(`${n} ${n === 1 ? "cue" : "cues"} approved. Cues that need attention stayed Draft.`);
  }

  function estimateSelected() {
    if (!selected) return;
    const r = remeasureEstimate(review, selected.id);
    if (!r.ok) {
      setError(r.error.message);
      return;
    }
    setError("");
    setReview(r.value);
    notify(`Cue ${selected.id} duration set to a word-count estimate. Not a voice measurement.`);
  }

  function move(delta: number) {
    const i = review.cues.findIndex((c) => c.id === selectedId);
    const next = review.cues[Math.min(Math.max(i + delta, 0), review.cues.length - 1)];
    if (!next) return;
    setSelectedId(next.id);
    rowRefs.current[next.id]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (isTextField(e.target) || dialogOpen) return;
    if (e.shiftKey && e.key === "A" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      setApproveAllOpen(true);
      return;
    }
    if (
      singleKeys &&
      e.key.toLowerCase() === "e" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.repeat
    ) {
      e.preventDefault();
      startEdit();
      return;
    }

    if (e.key === "?") {
      e.preventDefault();
      setShowKeyboardMap(true);
      return;
    }
    if (e.key === "Escape") {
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
    if (action === "reject") {
      e.preventDefault();
      openReject();
    } else if (action) {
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
          minHeight: "40px",
          flexWrap: "wrap",
          gap: "var(--gn-space-2)",
          borderBottom: "var(--gn-hairline) solid var(--gn-border)",
          background: "var(--gn-surface-1)",
          padding: "var(--gn-space-1) var(--gn-space-4)",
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
          <button
            type="button"
            className="gn-button gn-button--sm"
            onClick={() => setApproveAllOpen(true)}
            disabled={summary.draft === 0}
          >
            Approve all (Shift A)
          </button>
          <a href="/studio/export" className="gn-button gn-button--primary gn-button--sm">
            Export
          </a>
          <a href="/studio/audit" className="gn-button gn-button--ghost gn-button--sm">
            Audit log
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

      <p
        className="gn-hint"
        style={{ margin: 0, padding: "var(--gn-space-1) var(--gn-space-4)" }}
        role="note"
      >
        {bundle.label}. Decisions stay in this browser.
      </p>

      {/* Pane tabs, shown below 1024 px (S15) */}
      <div className="gn-studio-tabs" role="tablist" aria-label="Studio panes">
        {(Object.keys(PANE_LABEL) as Pane[]).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={pane === p}
            onClick={() => setPane(p)}
          >
            {PANE_LABEL[p]}
          </button>
        ))}
      </div>

      {/* Main 3-Pane Editing Suite */}
      <div className="gn-studio-layout">
        {/* LEFT PANE: Cue List */}
        <aside
          className="gn-studio-pane gn-studio-pane--left"
          aria-label="Cue list"
          data-active={pane === "cues"}
        >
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
                fontSize: "var(--gn-text-xs)",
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
                    if (window.matchMedia("(max-width: 1024px)").matches) setPane("inspect");
                  }}
                >
                  <span className="gn-cue-row-index">{idx + 1}</span>
                  <div className="gn-cue-row-content">
                    <p className="gn-cue-row-text">{cue.text}</p>
                    <div className="gn-cue-row-meta">
                      <span>{formatTimestamp(cue.anchor)}</span>
                      <span>·</span>
                      <span>
                        {cue.duration === undefined
                          ? "Not measured"
                          : formatTimestamp(cue.duration)}
                      </span>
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
                      <span
                        className="gn-badge gn-badge--unplaced"
                        style={{ fontSize: "var(--gn-text-xs)" }}
                      >
                        Unplaced
                      </span>
                    )}
                    {placement.kind === "placed" && (
                      <span
                        className="gn-mono"
                        style={{ fontSize: "var(--gn-text-xs)", color: "var(--gn-success)" }}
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
              fontSize: "var(--gn-text-xs)",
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
        <section
          className="gn-studio-pane gn-studio-pane--center"
          aria-label="Player and timeline"
          data-active={pane === "player"}
        >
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
                background: "var(--gn-surface-0)",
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
                  fontSize: "var(--gn-text-xs)",
                  background: "var(--gn-surface-1)",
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
                  background: "var(--gn-surface-1)",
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
                style={{ fontSize: "var(--gn-text-xs)" }}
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
                  fontSize: "var(--gn-text-xs)",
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
        <aside
          className="gn-studio-pane gn-studio-pane--right"
          aria-label="Cue inspector"
          data-active={pane === "inspect"}
        >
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
                    style={{ fontSize: "var(--gn-text-xs)", color: "var(--gn-text-tertiary)" }}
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
                          if (decide("edit", selected.id, { newText: editedText })) {
                            setIsEditingText(false);
                          }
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
                  <span>
                    {selected.duration === undefined
                      ? "Not measured"
                      : formatTimestamp(selected.duration)}
                  </span>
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
                    <button type="button" className="gn-button gn-button--sm" onClick={startEdit}>
                      Edit to shorten text
                    </button>
                  </div>
                </div>
              )}

              {selected.status === "draft" &&
                selected.measuredHash !==
                  measureHash(selected.text, bundle.voiceId, bundle.speakingRate) && (
                  <div className="gn-panel" role="note" style={{ fontSize: "13px" }}>
                    <strong>Duration is out of date.</strong> The text changed after the duration
                    was measured, so this cue cannot be approved yet. This build has no voice, so it
                    can only set a word-count estimate.
                    <div style={{ marginTop: "var(--gn-space-2)" }}>
                      <button
                        type="button"
                        className="gn-button gn-button--sm"
                        onClick={estimateSelected}
                      >
                        Use word-count estimate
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
                    onClick={openReject}
                  >
                    <span>Reject</span>
                    <span className="gn-kbd">R</span>
                  </button>

                  <button type="button" className="gn-button" onClick={startEdit}>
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

      {showKeyboardMap && (
        <Dialog title="Keyboard shortcuts" onClose={() => setShowKeyboardMap(false)}>
          <div>
            <div
              className="gn-row"
              style={{ justifyContent: "flex-end", marginBottom: "var(--gn-space-3)" }}
            >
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
                    <span className="gn-kbd">Shift</span> + <span className="gn-kbd">A</span>
                  </td>
                  <td>Open the approve-all gate</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">Ctrl</span> + <span className="gn-kbd">K</span>
                  </td>
                  <td>Go to any screen</td>
                </tr>
                <tr>
                  <td>
                    <span className="gn-kbd">?</span>
                  </td>
                  <td>Open this keyboard map</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Dialog>
      )}

      {rejectOpen && selected && (
        <Dialog title={`Reject cue ${selected.id}`} onClose={() => setRejectOpen(false)}>
          <p className="gn-mono" style={{ fontSize: "13px", margin: "0 0 var(--gn-space-3)" }}>
            {selected.text}
          </p>
          <fieldset className="gn-field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="gn-label">Reason (kept in the audit log)</legend>
            {REJECT_REASONS.map((r) => (
              <label
                key={r.code}
                style={{
                  display: "flex",
                  gap: "var(--gn-space-2)",
                  minHeight: "var(--gn-target-min)",
                  alignItems: "center",
                }}
              >
                <input
                  type="radio"
                  name="reject-reason"
                  value={r.code}
                  checked={rejectCode === r.code}
                  onChange={() => {
                    setRejectCode(r.code);
                    setRejectError("");
                  }}
                />
                {r.label}
              </label>
            ))}
          </fieldset>
          <div className="gn-field">
            <label className="gn-label" htmlFor="reject-note">
              Note (optional, {280 - rejectText.length} characters left)
            </label>
            <textarea
              id="reject-note"
              className="gn-textarea"
              maxLength={200}
              value={rejectText}
              onChange={(e) => setRejectText(e.target.value)}
            />
          </div>
          {rejectError && (
            <p role="alert" style={{ color: "var(--gn-danger)", margin: "0 0 var(--gn-space-3)" }}>
              {rejectError}
            </p>
          )}
          <div className="gn-row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="gn-button" onClick={() => setRejectOpen(false)}>
              Cancel
            </button>
            <button type="button" className="gn-button gn-button--danger" onClick={confirmReject}>
              Reject cue
            </button>
          </div>
        </Dialog>
      )}

      {approveAllOpen && (
        <ApproveAllDialog
          review={review}
          onCancel={() => setApproveAllOpen(false)}
          onConfirm={runApproveAll}
        />
      )}
    </div>
  );
}

function ApproveAllDialog({
  review,
  onCancel,
  onConfirm,
}: {
  review: ReviewState;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const plan = approveAllPlan(review, new Date().toISOString());
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  return (
    <Dialog title="Approve all Draft cues" onClose={onCancel} initialFocus={cancelRef}>
      <p style={{ margin: "0 0 var(--gn-space-3)" }}>
        You are about to approve{" "}
        <strong>
          {plan.eligible.length} {plan.eligible.length === 1 ? "cue" : "cues"}
        </strong>{" "}
        without reading them one by one. Each approval is written to the audit log under your name.
        Rejected cues are not touched.
      </p>
      {plan.blocked.length > 0 && (
        <div className="gn-panel" style={{ marginBottom: "var(--gn-space-3)" }}>
          <strong>{plan.blocked.length} stay Draft and need you:</strong>
          <ul style={{ margin: "var(--gn-space-2) 0 0", paddingLeft: "var(--gn-space-4)" }}>
            {plan.blocked.map((b) => (
              <li key={b.cueId}>
                <span className="gn-mono">{b.cueId}</span>: {b.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="gn-row" style={{ justifyContent: "flex-end" }}>
        <button ref={cancelRef} type="button" className="gn-button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="gn-button gn-button--primary"
          disabled={plan.eligible.length === 0}
          onClick={onConfirm}
        >
          Approve {plan.eligible.length} {plan.eligible.length === 1 ? "cue" : "cues"}
        </button>
      </div>
    </Dialog>
  );
}

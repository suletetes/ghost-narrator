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
  "no-gap": "no gap is long enough",
  "outside-tolerance": "no gap within the placement tolerance of its anchor",
  "order-conflict": "it would play out of order",
  "pause-budget": "the pause budget is used up",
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

export function Studio({ bundle }: { bundle: StoredBundle }) {
  const [review, setReview] = useState<ReviewState>(() => initialReview(bundle));
  const [selectedId, setSelectedId] = useState<string>(bundle.cues[0]?.id ?? "");
  const [singleKeys, setSingleKeys] = useState(true);
  const [error, setError] = useState("");
  const [exported, setExported] = useState<{ vtt: string; cueCount: number } | null>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const summary = reviewSummary(review);
  const selected = review.cues.find((c) => c.id === selectedId);
  const approvedCount = exportApprovedVtt(review).cueCount;

  function decide(action: DecisionAction, cueId: string) {
    const result = applyDecision(review, cueId, action, new Date().toISOString());
    if (!result.ok) {
      setError(result.error.message);
      announce(`Not done. ${result.error.message}`);
      return;
    }
    setError("");
    setExported(null);
    setReview(result.value);
    const extra = action === "reject" ? " Restore it from the cue panel." : "";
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
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (isTextField(e.target)) return;
      e.preventDefault();
      move(e.key === "ArrowDown" ? 1 : -1);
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
        inTextField: isTextField(e.target),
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

  function download() {
    const out = exportApprovedVtt(review);
    setExported(out);
    const url = URL.createObjectURL(new Blob([out.vtt], { type: "text/vtt" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "approved-cues.vtt";
    a.click();
    URL.revokeObjectURL(url);
    announce(`Exported ${out.cueCount} approved ${out.cueCount === 1 ? "cue" : "cues"}.`);
  }

  return (
    <section aria-labelledby="studio-title" className="gn-studio">
      <h1 id="studio-title" className="gn-title">
        Studio review
      </h1>
      <p className="gn-badge">
        {bundle.label}. {bundle.title}. Decisions stay in this page and are not saved.
      </p>

      <p className="gn-lede" id="summary">
        {summary.reviewed} of {summary.total} cues reviewed. {summary.draft} still Draft.
        {summary.unplaced > 0 ? ` ${summary.unplaced} approved but unplaced.` : ""}
        {summary.readyToExport ? " Ready to export." : ""}
      </p>

      <label className="gn-switch">
        <input
          type="checkbox"
          checked={singleKeys}
          onChange={(e) => setSingleKeys(e.target.checked)}
        />
        Single-key shortcuts (A approves or restores, R rejects, Up and Down move)
      </label>

      <div className="gn-review" onKeyDown={onKeyDown}>
        <div role="group" aria-label="Cue list" className="gn-cue-list">
          <ul className="gn-list">
            {review.cues.map((cue) => {
              const isSelected = cue.id === selectedId;
              return (
                <li key={cue.id} className="gn-row" data-status={cue.status}>
                  <button
                    type="button"
                    ref={(el) => {
                      rowRefs.current[cue.id] = el;
                    }}
                    tabIndex={isSelected ? 0 : -1}
                    aria-current={isSelected ? "true" : undefined}
                    className="gn-row-button"
                    onClick={() => setSelectedId(cue.id)}
                  >
                    <span className="gn-mono">{formatTimestamp(cue.anchor)}</span>
                    <span className="gn-row-text">{cue.text}</span>
                    <span className="gn-status">{STATUS_LABEL[cue.status]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div role="group" aria-label="Selected cue" className="gn-inspector">
          {selected ? (
            <>
              <h2 className="gn-subtitle">Cue {selected.id}</h2>
              <p>{selected.text}</p>
              <dl className="gn-facts">
                <dt>Status</dt>
                <dd>{STATUS_LABEL[selected.status]}</dd>
                <dt>Anchor</dt>
                <dd className="gn-mono">{formatTimestamp(selected.anchor)}</dd>
                <dt>Spoken length</dt>
                <dd className="gn-mono">{formatTimestamp(selected.duration)}</dd>
                <dt>Placement</dt>
                <dd>{describePlacement(placementFor(review, selected.id))}</dd>
              </dl>
              <div className="gn-actions">
                <button
                  type="button"
                  className="gn-button gn-button--primary"
                  aria-keyshortcuts={singleKeys ? "A" : undefined}
                  disabled={selected.status !== "draft"}
                  onClick={() => decide("approve", selected.id)}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="gn-button gn-button--danger"
                  aria-keyshortcuts={singleKeys ? "R" : undefined}
                  disabled={selected.status === "rejected"}
                  onClick={() => decide("reject", selected.id)}
                >
                  Reject
                </button>
                {selected.status === "rejected" ? (
                  <button
                    type="button"
                    className="gn-button"
                    aria-keyshortcuts={singleKeys ? "A" : undefined}
                    onClick={() => decide("restore", selected.id)}
                  >
                    Restore to Draft
                  </button>
                ) : null}
              </div>
              <p className="gn-note">Approving cannot be undone here. Reject can be restored.</p>
            </>
          ) : (
            <p>This bundle has no cues.</p>
          )}
          {error ? (
            <p className="gn-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      <div className="gn-export">
        <h2 className="gn-subtitle">Export</h2>
        <p id="export-help">
          The file holds only Approved cues that the scheduler placed. Draft, Rejected and unplaced
          cues are left out.
        </p>
        <button
          type="button"
          className="gn-button gn-button--primary"
          aria-describedby="export-help"
          disabled={approvedCount === 0}
          onClick={download}
        >
          Export approved cues (WebVTT)
        </button>
        {approvedCount === 0 ? <p className="gn-note">Approve a placed cue to export.</p> : null}
        {exported ? (
          <pre className="gn-pre gn-mono" aria-label="Exported WebVTT">
            {exported.vtt}
          </pre>
        ) : null}
      </div>
    </section>
  );
}

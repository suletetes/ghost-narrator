"use client";

import { useEffect, useRef, useState } from "react";
import { notify } from "../../../../src/announce";
import { STAGES, draftsVisible, stageStates, stageSummary } from "../../../../src/analysis";
import { BUNDLE_LABEL, FIXTURE_BUNDLE } from "../../../../src/fixture-bundle";
import { Dialog } from "../../../components/dialog";

export default function AnalysisPage() {
  const [name, setName] = useState("Sample clip");
  const [stage, setStage] = useState(3);
  const [cancelled, setCancelled] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const keepRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("name");
    if (n) setName(n.slice(0, 120));
  }, []);

  const finished = stage > STAGES.length;
  const states = stageStates(stage);

  function step() {
    const next = stage + 1;
    setStage(next);
    notify(stageSummary(next));
  }

  return (
    <div className="gn-main" style={{ maxWidth: "960px" }}>
      <nav aria-label="Breadcrumb" className="gn-row" style={{ fontSize: "13px" }}>
        <a href="/projects" className="gn-link">
          Projects
        </a>
        <span aria-hidden="true">/</span>
        <a href="/projects/new" className="gn-link">
          New project
        </a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Analysis</span>
      </nav>
      <h1 className="gn-headline" style={{ margin: "var(--gn-space-2) 0" }}>
        {name}
      </h1>
      <p className="gn-panel" role="note" style={{ margin: "0 0 var(--gn-space-4)" }}>
        <span className="gn-tag">Preview</span> The analysis pipeline is Planned. No analysis is
        running and no video was read. The stages below are the intended order; use the button to
        step through them.
      </p>

      {cancelled ? (
        <div className="gn-panel gn-stack" role="status">
          <strong>Analysis cancelled</strong>
          <p style={{ margin: 0 }}>Your project is unchanged. Nothing was running.</p>
          <div className="gn-row">
            <button
              type="button"
              className="gn-button gn-button--primary"
              onClick={() => {
                setCancelled(false);
                setStage(3);
                notify("Preview restarted at stage 3.");
              }}
            >
              Restart preview
            </button>
            <a href="/projects" className="gn-button">
              Back to projects
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="gn-row" style={{ justifyContent: "space-between" }}>
            <p role="status" style={{ margin: 0, fontWeight: 600 }}>
              {stageSummary(stage)}
            </p>
            <div className="gn-row">
              {finished ? (
                <a href="/studio" className="gn-button gn-button--primary">
                  Open in Studio
                </a>
              ) : (
                <button type="button" className="gn-button gn-button--primary" onClick={step}>
                  Step to next stage
                </button>
              )}
              <button type="button" className="gn-button" onClick={() => setConfirm(true)}>
                Cancel analysis
              </button>
            </div>
          </div>

          <ol
            className="gn-table-container"
            aria-label="Analysis pipeline"
            style={{ listStyle: "none", padding: 0, margin: "var(--gn-space-4) 0" }}
          >
            {states.map((s, i) => (
              <li
                key={s.name}
                className="gn-stage"
                data-state={s.state}
                aria-current={s.state === "running" ? "step" : undefined}
              >
                <span className="gn-mono">{i + 1}</span>
                <span>{s.name}</span>
                <span className="gn-mono" style={{ fontSize: "12px" }}>
                  {s.state === "done" ? "Done" : s.state === "running" ? "Running" : "Waiting"}
                </span>
              </li>
            ))}
          </ol>
          <p className="gn-hint">
            No percentage is shown. A stage is either waiting, running or done.
          </p>
        </>
      )}

      <section aria-labelledby="drafts-heading">
        <h2 id="drafts-heading" className="gn-subtitle">
          Drafts so far
        </h2>
        {draftsVisible(stage) && !cancelled ? (
          <>
            <p className="gn-hint">{BUNDLE_LABEL}. These lines are an invented sample.</p>
            <ul className="gn-stack" style={{ listStyle: "none", padding: 0 }}>
              {FIXTURE_BUNDLE.cues.map((c) => (
                <li key={c.id} className="gn-card">
                  <span className="gn-tag">{c.id}</span> {c.text}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="gn-hint">No drafts yet. Drafts start at stage 5.</p>
        )}
      </section>

      {confirm && (
        <Dialog title="Cancel analysis" onClose={() => setConfirm(false)} initialFocus={keepRef}>
          <p>This stops the preview. Your project is unchanged.</p>
          <div className="gn-row" style={{ justifyContent: "flex-end" }}>
            <button
              ref={keepRef}
              type="button"
              className="gn-button"
              onClick={() => setConfirm(false)}
            >
              Keep going
            </button>
            <button
              type="button"
              className="gn-button gn-button--danger"
              onClick={() => {
                setConfirm(false);
                setCancelled(true);
                notify("Analysis cancelled.");
              }}
            >
              Cancel analysis
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

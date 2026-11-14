"use client";

import { useState } from "react";
import { notify } from "../../src/announce";

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="gn-card gn-stack" aria-label={label} style={{ gap: "var(--gn-space-3)" }}>
      <span
        className="gn-mono"
        style={{ fontSize: "var(--gn-text-xs)", color: "var(--gn-text-tertiary)" }}
      >
        {label.toUpperCase()}
      </span>
      {children}
    </section>
  );
}

export default function StatesPage() {
  const [loading, setLoading] = useState(false);

  function retry() {
    setLoading(true);
    notify("Retrying.");
    setTimeout(() => {
      setLoading(false);
      notify("Retry finished. This sheet shows the pattern only, nothing was retried.");
    }, 900);
  }

  return (
    <div className="gn-main">
      <h1 className="gn-headline" style={{ margin: 0 }}>
        System states
      </h1>
      <p className="gn-lede">
        How the Booth shows empty, error, offline, partial and loading states. These frames are
        reference patterns with sample wording, not live status.
      </p>
      <div className="gn-grid-3">
        <Frame label="Empty project list">
          <strong>No projects yet</strong>
          <p style={{ margin: 0 }}>A project is one clip and its description track.</p>
          <div className="gn-row">
            <a href="/demo" className="gn-button gn-button--primary gn-button--sm">
              Open the demo clip
            </a>
            <a href="/app" className="gn-button gn-button--sm">
              Upload a video
            </a>
          </div>
        </Frame>
        <Frame label="Empty cue list (analyzing)">
          <strong>No drafts yet</strong>
          <p style={{ margin: 0 }}>Stage 3 of 8, Title cards, is running.</p>
          <p className="gn-hint" style={{ margin: 0 }}>
            Draft cues begin at stage 5.
          </p>
        </Frame>
        <Frame label="Analysis finished with no drafts">
          <strong>Analysis finished with no drafts</strong>
          <p style={{ margin: 0 }}>No suitable gaps or candidate cues were found in this clip.</p>
          <a href="/app" className="gn-button gn-button--sm">
            Try another clip
          </a>
        </Frame>
        <Frame label="Error with code">
          <span className="gn-badge gn-badge--rejected">Error</span>
          <span className="gn-mono">E_FFMPEG</span>
          <p style={{ margin: 0 }}>
            A video processing step failed at Shots. Your project is unchanged.
          </p>
          <div className="gn-row">
            <button type="button" className="gn-button gn-button--sm" onClick={retry}>
              Retry
            </button>
            <button
              type="button"
              className="gn-button gn-button--sm"
              onClick={() => {
                const copy = navigator.clipboard?.writeText("E_FFMPEG at Shots (sample)");
                if (!copy) {
                  notify("Details could not be copied.");
                  return;
                }
                copy.then(
                  () => notify("Details copied."),
                  () => notify("Details could not be copied."),
                );
              }}
            >
              Copy details
            </button>
          </div>
        </Frame>
        <Frame label="Offline banner">
          <strong>You are offline</strong>
          <p style={{ margin: 0 }}>
            Actions are disabled until the connection returns. The text in the editor is kept.
          </p>
          <p className="gn-hint" style={{ margin: 0 }}>
            Nothing is queued. Reconnect, then repeat the action. The real banner appears on every
            page when your browser goes offline.
          </p>
        </Frame>
        <Frame label="Partial result">
          <strong>5 of 6 cues drafted</strong>
          <p style={{ margin: 0 }}>
            Shot 6 failed with E_VISION_INVALID. The other 5 cues are ready.
          </p>
          <div className="gn-row">
            <button type="button" className="gn-button gn-button--sm" onClick={retry}>
              Retry shot 6
            </button>
            <a href="/app" className="gn-button gn-button--sm">
              Continue without it
            </a>
          </div>
        </Frame>
      </div>

      <section aria-labelledby="skel" style={{ marginTop: "var(--gn-space-8)" }}>
        <h2 id="skel" className="gn-subtitle">
          Loading
        </h2>
        <p className="gn-hint">A skeleton appears only when loading takes longer than 200 ms.</p>
        <div className="gn-card gn-stack" aria-busy={loading}>
          {loading ? (
            <>
              <span className="gn-visually-hidden">Loading cues</span>
              <div className="gn-skeleton" style={{ width: "80%" }} />
              <div className="gn-skeleton" style={{ width: "60%" }} />
              <div className="gn-skeleton" style={{ width: "70%" }} />
            </>
          ) : (
            <p style={{ margin: 0 }}>Press Retry in a frame above to see the skeleton.</p>
          )}
        </div>
      </section>
    </div>
  );
}

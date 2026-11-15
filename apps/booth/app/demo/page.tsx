"use client";

import { useMemo, useState } from "react";
import type { SpeechSpan } from "@ghost-narrator/core";
import { announce } from "../../src/announce";
import { FIXTURE_BUNDLE } from "../../src/fixture-bundle";
import type { StoredBundle } from "../../src/fixture-bundle";
import { Studio } from "../../components/demo/PrototypeStudio";
import { SampleTiming } from "../../components/demo/SampleTiming";
import { RECORDED_DEMO_BUNDLE_AVAILABLE } from "../../lib/demo-bundle";

export default function DemoPage() {
  const [resetKey, setResetKey] = useState(0);
  const [speech, setSpeech] = useState<SpeechSpan[]>(FIXTURE_BUNDLE.speech);
  // The sample bundle with the in-page speech edits. Nothing here is stored (A-18).
  const sampleBundle = useMemo<StoredBundle>(() => ({ ...FIXTURE_BUNDLE, speech }), [speech]);

  function resetDemo() {
    setSpeech(FIXTURE_BUNDLE.speech);
    setResetKey((k) => k + 1);
    announce("Demo state reset to initial sample.");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", flex: 1 }}>
      {/* S03 Demo Banner */}
      <div
        style={{
          background: "var(--gn-surface-2)",
          borderBottom: "var(--gn-hairline) solid var(--gn-border)",
          padding: "var(--gn-space-2) var(--gn-space-6)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "var(--gn-space-3)",
          fontSize: "13px",
        }}
        role="region"
        aria-label="Demo notice"
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--gn-space-3)" }}>
          <span
            className="gn-tag"
            style={{ color: "var(--gn-accent)", borderColor: "var(--gn-accent)" }}
          >
            Sample
          </span>
          <span style={{ color: "var(--gn-text-secondary)" }}>
            {RECORDED_DEMO_BUNDLE_AVAILABLE
              ? "Recorded demo from a real pipeline run. Edits stay in this page and are not saved."
              : "No recorded demo bundle yet. The clip below is a labelled sample, not a pipeline run. Edits stay in this page and are not saved."}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--gn-space-3)" }}>
          <button
            type="button"
            className="gn-button gn-button--sm"
            onClick={resetDemo}
            title="Restore the initial sample review state and sample timing"
          >
            Reset the demo
          </button>
          <a href="/app" className="gn-button gn-button--primary gn-button--sm">
            Make your own project
          </a>
        </div>
      </div>

      <SampleTiming bundle={sampleBundle} speech={speech} onChange={setSpeech} />

      {/* S05 Studio instance key-reset on demand */}
      <Studio key={resetKey} bundle={sampleBundle} />
    </div>
  );
}

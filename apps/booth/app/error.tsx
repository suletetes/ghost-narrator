"use client";

import { useState } from "react";
import { announce } from "../src/announce";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const correlationId = error.digest || "err-local-session";

  function copyCorrelationId() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(correlationId).then(
        () => {
          setCopied(true);
          announce("Correlation code copied to clipboard.");
          setTimeout(() => setCopied(false), 2000);
        },
        () => announce("The correlation code could not be copied. Select it and copy it by hand."),
      );
    } else {
      // No clipboard API (for example an insecure context). Tell the reader to copy by hand.
      announce("The correlation code could not be copied. Select it and copy it by hand.");
    }
  }

  return (
    <div
      className="gn-main"
      style={{ maxWidth: "640px", paddingTop: "var(--gn-space-12)" }}
      role="alert"
    >
      <h1
        className="gn-headline"
        style={{ fontSize: "2rem", color: "var(--gn-danger)", margin: "0 0 var(--gn-space-3)" }}
      >
        Something went wrong
      </h1>
      <p className="gn-lede">
        The action or page failed to load. Any unsaved edits stay in this tab.
      </p>

      <div
        className="gn-panel"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "var(--gn-space-6)",
          padding: "var(--gn-space-3) var(--gn-space-4)",
        }}
      >
        <div>
          <span
            style={{
              fontSize: "var(--gn-text-xs)",
              color: "var(--gn-text-tertiary)",
              textTransform: "uppercase",
              display: "block",
            }}
          >
            Correlation id
          </span>
          <span
            className="gn-mono"
            style={{ fontSize: "13px", color: "var(--gn-text-primary)", userSelect: "text" }}
          >
            {correlationId}
          </span>
        </div>
        <button type="button" className="gn-button gn-button--sm" onClick={copyCorrelationId}>
          {copied ? "Copied" : "Copy id"}
        </button>
      </div>

      <div
        style={{
          display: "flex",
          gap: "var(--gn-space-3)",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <button type="button" className="gn-button gn-button--primary" onClick={() => reset()}>
          Retry
        </button>
        <button
          type="button"
          className="gn-button"
          onClick={() => {
            if (typeof window !== "undefined") window.history.back();
          }}
        >
          Go back
        </button>
        <a href="/" className="gn-button">
          Home
        </a>
      </div>
    </div>
  );
}

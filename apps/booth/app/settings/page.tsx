"use client";

import { useRef, useState } from "react";
import { announce } from "../../src/announce";

export default function SettingsPage() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [singleKeyShortcuts, setSingleKeyShortcuts] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [voice, setVoice] = useState("Joanna-Neural");
  const [speakingRate, setSpeakingRate] = useState("1.0");
  const [showClearModal, setShowClearModal] = useState(false);

  const clearButtonRef = useRef<HTMLButtonElement | null>(null);

  function toggleTheme(newTheme: "dark" | "light") {
    setTheme(newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
    announce(`Theme changed to ${newTheme}.`);
  }

  function handleClearData() {
    if (typeof localStorage !== "undefined") {
      localStorage.clear();
    }
    setShowClearModal(false);
    clearButtonRef.current?.focus();
    announce("Local device data cleared.");
  }

  return (
    <div className="gn-main" style={{ maxWidth: "720px" }}>
      <div style={{ marginBottom: "var(--gn-space-8)" }}>
        <h1 className="gn-headline" style={{ margin: 0 }}>
          Settings
        </h1>
        <p className="gn-lede">Preferences are saved on this device and apply immediately.</p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--gn-space-8)" }}>
        {/* Appearance Section */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">Appearance</h2>
          <div className="gn-field">
            <span className="gn-label">Color theme</span>
            <div style={{ display: "flex", gap: "var(--gn-space-3)" }}>
              <button
                type="button"
                className={`gn-button ${theme === "dark" ? "gn-button--primary" : ""}`}
                onClick={() => toggleTheme("dark")}
              >
                Dark (Default)
              </button>
              <button
                type="button"
                className={`gn-button ${theme === "light" ? "gn-button--primary" : ""}`}
                onClick={() => toggleTheme("light")}
              >
                Light
              </button>
            </div>
          </div>
        </section>

        {/* Accessibility Section */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">Keyboard and motion</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--gn-space-4)" }}>
            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "var(--gn-space-3)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={singleKeyShortcuts}
                onChange={(e) => setSingleKeyShortcuts(e.target.checked)}
                style={{ marginTop: "4px" }}
              />
              <div>
                <span style={{ fontWeight: 600, fontSize: "14px", display: "block" }}>
                  Single-key review shortcuts
                </span>
                <span className="gn-hint">
                  Allows A to approve, R to reject, E to edit, and Space to play. Disabled
                  automatically inside text fields.
                </span>
              </div>
            </label>

            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "var(--gn-space-3)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                style={{ marginTop: "4px" }}
              />
              <div>
                <span style={{ fontWeight: 600, fontSize: "14px", display: "block" }}>
                  Reduced motion
                </span>
                <span className="gn-hint">
                  Zeroes out timeline animations and UI transition curves.
                </span>
              </div>
            </label>
          </div>
        </section>

        {/* Voice and Speech Synthesis */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">Voice synthesis preview</h2>
          <div className="gn-field">
            <label className="gn-label" htmlFor="voice-select">
              Default Polly voice
            </label>
            <select
              id="voice-select"
              className="gn-select"
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
            >
              <option value="Joanna-Neural">Joanna (Neural, US English)</option>
              <option value="Matthew-Neural">Matthew (Neural, US English)</option>
              <option value="Amy-Neural">Amy (Neural, British English)</option>
            </select>
          </div>

          <div className="gn-field">
            <label className="gn-label" htmlFor="rate-select">
              Speaking rate multiplier
            </label>
            <select
              id="rate-select"
              className="gn-select"
              value={speakingRate}
              onChange={(e) => setSpeakingRate(e.target.value)}
            >
              <option value="0.9">0.9x (Deliberate)</option>
              <option value="1.0">1.0x (Standard)</option>
              <option value="1.1">1.1x (Brisk)</option>
            </select>
          </div>
        </section>

        {/* Data and Privacy */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">Device data and privacy</h2>
          <p
            style={{
              fontSize: "14px",
              color: "var(--gn-text-secondary)",
              margin: "0 0 var(--gn-space-4)",
            }}
          >
            Ghost Narrator stores your settings and draft review state locally. Nothing is uploaded
            to tracking servers.
          </p>
          <button
            ref={clearButtonRef}
            type="button"
            className="gn-button gn-button--danger"
            onClick={() => setShowClearModal(true)}
          >
            Clear device data
          </button>
        </section>
      </div>

      {/* Clear device data dialog */}
      {showClearModal && (
        <div
          className="gn-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-dialog-title"
        >
          <div className="gn-dialog">
            <h2
              id="clear-dialog-title"
              className="gn-headline"
              style={{ margin: "0 0 var(--gn-space-3)" }}
            >
              Clear device data
            </h2>
            <p
              style={{
                fontSize: "14px",
                color: "var(--gn-text-secondary)",
                lineHeight: "1.5",
                margin: "0 0 var(--gn-space-6)",
              }}
            >
              This will remove all locally stored preferences, theme settings, and in-memory review
              state from this browser. This cannot be undone.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--gn-space-3)" }}>
              <button type="button" className="gn-button" onClick={() => setShowClearModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="gn-button gn-button--danger"
                onClick={handleClearData}
              >
                Clear all data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

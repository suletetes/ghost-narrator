"use client";

import { useEffect, useRef, useState } from "react";
import { notify } from "../../src/announce";
import { RATES, VOICES, DEFAULT_SETTINGS, loadSettings, saveSettings } from "../../src/settings";
import type { Settings } from "../../src/settings";
import { browserStore, clearAppData } from "../../src/storage";
import { Dialog } from "../components/dialog";
import { applyDocumentSettings } from "../components/shell";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [showClearModal, setShowClearModal] = useState(false);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setSettings(loadSettings(browserStore()));
  }, []);

  function update(patch: Partial<Settings>, message: string) {
    const next = { ...settings, ...patch };
    setSettings(next);
    applyDocumentSettings(next.theme, next.reducedMotion);
    const saved = saveSettings(browserStore(), next);
    notify(saved ? message : "Saved for this tab only. This browser blocks storage.");
  }

  function handleClearData() {
    const removed = clearAppData(browserStore());
    setSettings(DEFAULT_SETTINGS);
    applyDocumentSettings(DEFAULT_SETTINGS.theme, DEFAULT_SETTINGS.reducedMotion);
    setShowClearModal(false);
    notify(`Device data cleared (${removed} saved items). Settings are back to defaults.`);
  }

  const { theme, singleKeyShortcuts, reducedMotion, voice, speakingRate } = settings;

  return (
    <div className="gn-main" style={{ maxWidth: "720px" }}>
      <div style={{ marginBottom: "var(--gn-space-8)" }}>
        <h1 className="gn-headline" style={{ margin: 0 }}>
          Settings
        </h1>
        <p className="gn-lede">
          Preferences are saved in this browser and apply immediately. Voice choices are stored
          only; this build does not synthesize speech.
        </p>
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
                onClick={() => update({ theme: "dark" }, "Theme changed to dark.")}
              >
                Dark (Default)
              </button>
              <button
                type="button"
                className={`gn-button ${theme === "light" ? "gn-button--primary" : ""}`}
                onClick={() => update({ theme: "light" }, "Theme changed to light.")}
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
                onChange={(e) =>
                  update(
                    { singleKeyShortcuts: e.target.checked },
                    `Single-key shortcuts ${e.target.checked ? "on" : "off"}.`,
                  )
                }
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
                onChange={(e) =>
                  update(
                    { reducedMotion: e.target.checked },
                    `Reduced motion ${e.target.checked ? "on" : "off"}.`,
                  )
                }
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
          <h2 className="gn-subtitle">Default voice</h2>
          <div className="gn-field">
            <label className="gn-label" htmlFor="voice-select">
              Default voice
            </label>
            <select
              id="voice-select"
              className="gn-select"
              value={voice}
              onChange={(e) => update({ voice: e.target.value }, "Default voice saved.")}
            >
              {VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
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
              onChange={(e) => update({ speakingRate: e.target.value }, "Speaking rate saved.")}
            >
              {RATES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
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
            Ghost Narrator stores your settings and your review session in this browser. Nothing is
            uploaded and there is no tracking.
          </p>
          <button
            type="button"
            className="gn-button gn-button--danger"
            onClick={() => setShowClearModal(true)}
          >
            Clear device data
          </button>
        </section>
      </div>

      {showClearModal && (
        <Dialog
          title="Clear device data"
          onClose={() => setShowClearModal(false)}
          initialFocus={cancelRef}
        >
          <p
            style={{
              fontSize: "14px",
              color: "var(--gn-text-secondary)",
              lineHeight: "1.5",
              margin: "0 0 var(--gn-space-6)",
            }}
          >
            This removes the settings and the saved review session that Ghost Narrator keeps in this
            browser. Nothing else is touched. This cannot be undone.
          </p>
          <div className="gn-row" style={{ justifyContent: "flex-end" }}>
            <button
              ref={cancelRef}
              type="button"
              className="gn-button"
              onClick={() => setShowClearModal(false)}
            >
              Cancel
            </button>
            <button type="button" className="gn-button gn-button--danger" onClick={handleClearData}>
              Clear all data
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

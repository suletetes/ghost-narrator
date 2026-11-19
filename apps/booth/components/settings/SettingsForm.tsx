"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { announce, announceAlert } from "../../src/announce";
import { Button } from "../ui/Button";

async function failureText(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    if (body.error?.code && body.error.message) return `${body.error.code}: ${body.error.message}`;
  } catch {
    // Use the status line below.
  }
  return `Request failed with status ${res.status}.`;
}

/**
 * Voice and speaking rate for the project. Saving re-measures every cue on the server (REQ-STU-012).
 * The voices come from POLLY_VOICE_IDS, so only configured voices can be chosen.
 */
export function SettingsForm({
  projectId,
  voices,
  voiceId,
  speakingRate,
  onSaved,
}: {
  projectId: string;
  voices: string[];
  voiceId: string | undefined;
  speakingRate: number | undefined;
  onSaved: () => void;
}) {
  // Start on a voice the server offers. A stored voice that is no longer offered is not sent back.
  const [voice, setVoice] = useState(
    voiceId !== undefined && voices.includes(voiceId) ? voiceId : (voices[0] ?? ""),
  );
  const [rate, setRate] = useState(String(speakingRate ?? 1));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const voiceFieldId = useId();
  const rateFieldId = useId();
  const errorId = useId();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(rate);
    if (!Number.isFinite(value) || value < 0.5 || value > 2) {
      setError("The speaking rate must be from 0.5 to 2.0.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voiceId: voice, speakingRate: value }),
      });
      if (!res.ok) {
        const message = await failureText(res);
        setError(message);
        announceAlert(message);
        return;
      }
      announce("Settings saved. Cues were measured again.");
      onSaved();
    } catch {
      const message = "The settings could not be saved. Check the connection.";
      setError(message);
      announceAlert(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="gn-stack" onSubmit={onSubmit} noValidate aria-label="Voice and speaking rate">
      <div className="gn-field">
        <label className="gn-label" htmlFor={voiceFieldId}>
          Voice
        </label>
        <select
          id={voiceFieldId}
          className="gn-select"
          value={voice}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => setVoice(e.target.value)}
        >
          {voices.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="gn-field">
        <label className="gn-label" htmlFor={rateFieldId}>
          Speaking rate (0.5 to 2.0)
        </label>
        <input
          id={rateFieldId}
          className="gn-input"
          type="number"
          min={0.5}
          max={2}
          step={0.1}
          value={rate}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => setRate(e.target.value)}
        />
      </div>
      {voices.length === 0 && (
        <p className="gn-hint">
          No voices are configured on this server (POLLY_VOICE_IDS), so the settings cannot be
          saved.
        </p>
      )}
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
      <div>
        <Button type="submit" variant="primary" disabled={busy || voices.length === 0}>
          Save voice and rate
        </Button>
      </div>
    </form>
  );
}

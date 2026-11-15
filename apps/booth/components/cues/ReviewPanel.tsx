"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { allowedActions } from "@ghost-narrator/core";
import type { DecisionAction } from "@ghost-narrator/core";
import { announce, announceAlert } from "../../src/announce";
import { Button } from "../ui/Button";
import { CUE_STATUS_TEXT } from "./CueList";
import type { CueView } from "./CueList";

const ACTION_LABEL: Partial<Record<DecisionAction, string>> = {
  approve: "Approve",
  edit: "Edit text",
  reject: "Reject",
  extend: "Extend with a pause",
  restore: "Restore to draft",
};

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
 * Review one cue. Only the actions the lifecycle allows for its current status are shown (booth
 * design 5). A reason is shown when there are none. Each action sends the cue version it read and
 * a fresh idempotency key.
 */
export function ReviewPanel({
  projectId,
  cue,
  unplaced = false,
  instructionFlagged = false,
  onChanged,
}: {
  projectId: string;
  cue: CueView;
  /** The scheduler could not place this approved cue. The shorter-version action is offered (A12). */
  unplaced?: boolean;
  /** The server flagged this cue's text for an instruction phrase. The text is shown as written. */
  instructionFlagged?: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(cue.text);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const textId = useId();
  const noteId = useId();
  const errorId = useId();
  // Flag is a table entry but has no label here: it is a separate route, shown in Listen mode.
  const actions = allowedActions(cue.status).filter((a) => ACTION_LABEL[a] !== undefined);

  async function send(action: DecisionAction, extra: { text?: string; note?: string } = {}) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/cues/${cue.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          version: cue.version,
          idempotencyKey: globalThis.crypto.randomUUID(),
          ...extra,
        }),
      });
      if (!res.ok) {
        const message = await failureText(res);
        setError(message);
        announceAlert(message);
        return;
      }
      setEditing(false);
      setNote("");
      announce(`${ACTION_LABEL[action] ?? action} saved. The cue list is refreshing.`);
      onChanged();
    } catch {
      setError("The change could not be sent. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  /** Asks the server for a shorter draft (A12). The new draft shows in the cue list after the refresh. */
  async function askShorter() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/cues/${cue.id}/shorten`, {
        method: "POST",
      });
      if (!res.ok) {
        const message = await failureText(res);
        setError(message);
        announceAlert(message);
        return;
      }
      announce("A shorter version was added as a new draft. Review it in the cue list.");
      onChanged();
    } catch {
      setError("The request could not be sent. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function onEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim() === "") {
      setError("Enter the description text.");
      return;
    }
    void send("edit", { text });
  }

  return (
    <section aria-labelledby={`${textId}-heading`} className="gn-stack">
      <h2 id={`${textId}-heading`} className="gn-headline" style={{ margin: 0 }}>
        Review cue
      </h2>
      <p>
        Status: <strong>{CUE_STATUS_TEXT[cue.status]}</strong>. Spoken length{" "}
        {Math.round(cue.duration)} ms.
      </p>
      {instructionFlagged && (
        <p>
          Flagged for review: the text contains a listed instruction phrase. The text is shown as
          written, and the status did not change.
        </p>
      )}
      {editing ? (
        <form className="gn-stack" onSubmit={onEdit} noValidate>
          <label className="gn-label" htmlFor={textId}>
            Description text
          </label>
          <textarea
            id={textId}
            className="gn-textarea"
            rows={3}
            maxLength={500}
            value={text}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="gn-row">
            <Button type="submit" variant="primary" disabled={busy}>
              Save text
            </Button>
            <Button onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <p>{cue.text}</p>
      )}
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
      {actions.length === 0 && <p className="gn-hint">No action is open for this cue.</p>}
      <div className="gn-row">
        {actions.map((action) => (
          <Button
            key={action}
            disabled={busy}
            variant={
              action === "approve" ? "primary" : action === "reject" ? "danger" : "secondary"
            }
            onClick={() => {
              if (action === "edit") {
                setText(cue.text);
                setEditing(true);
                return;
              }
              void send(
                action,
                action === "reject" && note.trim() !== "" ? { note: note.trim() } : {},
              );
            }}
          >
            {ACTION_LABEL[action]}
          </Button>
        ))}
        {unplaced && cue.status === "approved" && (
          <Button disabled={busy} onClick={() => void askShorter()}>
            Ask for a shorter version
          </Button>
        )}
      </div>
      {actions.includes("reject") && (
        <div className="gn-field">
          <label className="gn-label" htmlFor={noteId}>
            Reject reason (optional, 280 characters at most)
          </label>
          <input
            id={noteId}
            className="gn-input"
            maxLength={280}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      )}
    </section>
  );
}

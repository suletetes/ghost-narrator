"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { allowedActions } from "@ghost-narrator/core";
import type { DecisionAction } from "@ghost-narrator/core";
import { announce, announceAlert } from "../../src/announce";
import { isStaleFailure } from "../../src/stale";
import { Button } from "../ui/Button";
import { StatusChip } from "../ui/StatusChip";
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
  number,
  windowText,
  onChanged,
}: {
  projectId: string;
  cue: CueView;
  /** The scheduler could not place this approved cue. The shorter-version action is offered (A12). */
  unplaced?: boolean;
  /** The server flagged this cue's text for an instruction phrase. The text is shown as written. */
  instructionFlagged?: boolean;
  /** Position of the cue in the list, shown as #N. */
  number?: number | undefined;
  /** Schedule window or reason text for the cue. */
  windowText?: string | undefined;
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
        if (isStaleFailure(message)) onChanged();
        return;
      }
      setEditing(false);
      setNote("");
      announce(`${ACTION_LABEL[action] ?? action} saved. The cue list is refreshing.`);
      onChanged();
    } catch {
      const message = "The change could not be sent. Check the connection and try again.";
      setError(message);
      announceAlert(message);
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
      const message = "The request could not be sent. Check the connection and try again.";
      setError(message);
      announceAlert(message);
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

  const primary = actions.filter((a) => a === "approve" || a === "restore");
  const secondary = actions.filter((a) => a !== "approve" && a !== "restore");

  return (
    <section aria-labelledby={`${textId}-heading`} className="gn-insp">
      <div className="gn-insp-head">
        <h2 id={`${textId}-heading`} className="gn-st-h2">
          Cue inspector
          {number !== undefined ? <span className="gn-mono gn-st-muted"> #{number}</span> : null}
        </h2>
        <StatusChip status={cue.status} />
      </div>
      {instructionFlagged && (
        <p className="gn-insp-flag" role="note">
          Flagged for review: the text contains a listed instruction phrase. The text is shown as
          written, and the status did not change.
        </p>
      )}
      {editing ? (
        <form className="gn-stack" onSubmit={onEdit} noValidate>
          <div className="gn-insp-labelrow">
            <label className="gn-label" htmlFor={textId}>
              Description text
            </label>
            <span className="gn-mono gn-st-muted">{wordCount(text)} words</span>
          </div>
          <textarea
            id={textId}
            className="gn-textarea"
            rows={4}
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
        <div className="gn-stack" style={{ gap: "var(--gn-space-1)" }}>
          <div className="gn-insp-labelrow">
            <span className="gn-st-eyebrow">Cue text</span>
            <span className="gn-mono gn-st-muted">{wordCount(cue.text)} words</span>
          </div>
          <p className="gn-insp-text">{cue.text}</p>
        </div>
      )}
      <dl className="gn-insp-facts gn-mono">
        <div>
          <dt>Status</dt>
          <dd>{CUE_STATUS_TEXT[cue.status]}</dd>
        </div>
        <div>
          <dt>Spoken length</dt>
          <dd>{Math.round(cue.duration)} ms</dd>
        </div>
        {windowText !== undefined && (
          <div>
            <dt>Window</dt>
            <dd>{windowText}</dd>
          </div>
        )}
        <div>
          <dt>Shot</dt>
          <dd>{cue.shotId}</dd>
        </div>
      </dl>
      {error && (
        <p id={errorId} role="alert" className="gn-st-error">
          {error}
        </p>
      )}
      {actions.length === 0 && <p className="gn-hint">No action is open for this cue.</p>}
      <div className="gn-insp-actions">
        {primary.map((action) => (
          <Button
            key={action}
            disabled={busy}
            variant="primary"
            className="gn-insp-wide"
            onClick={() => void send(action)}
          >
            {ACTION_LABEL[action]}
          </Button>
        ))}
        {secondary.length > 0 && (
          <div className="gn-insp-split">
            {secondary.map((action) => (
              <Button
                key={action}
                disabled={busy}
                variant={action === "reject" ? "danger" : "secondary"}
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
          </div>
        )}
        {unplaced && cue.status === "approved" && (
          <Button disabled={busy} className="gn-insp-wide" onClick={() => void askShorter()}>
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
      <p className="gn-insp-foot gn-mono">
        Model id and prompt version are recorded with each draft.
      </p>
    </section>
  );
}

function wordCount(text: string): number {
  const t = text.trim();
  return t === "" ? 0 : t.split(/\s+/).length;
}

"use client";

import { useCallback, useEffect, useId, useState } from "react";
import type { FormEvent } from "react";
import { announce } from "../../src/announce";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";

type Access = "loading" | "visitor" | "describer" | "unknown";

/** Fired after the session class changes, so pages that list projects can load again. */
export const ACCESS_EVENT = "gn:access-changed";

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
 * Shows whether this browser is a visitor or a describer, and lets a visitor enter the invite code
 * (REQ-SEC-025). Only a describer can create, analyze and review. The code is sent once and never
 * kept in the page.
 */
export function AccessControl({ compact = false }: { compact?: boolean }) {
  const [access, setAccess] = useState<Access>("loading");
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldId = useId();
  const errorId = useId();

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      if (!res.ok) {
        setAccess("unknown");
        return;
      }
      const body = (await res.json()) as { session?: { class?: string } };
      setAccess(body.session?.class === "describer" ? "describer" : "visitor");
    } catch {
      setAccess("unknown");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim() === "") {
      setError("Enter the invite code.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/session/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: code.trim() }),
      });
      if (!res.ok) {
        setError(await failureText(res));
        return;
      }
      setCode("");
      setOpen(false);
      setAccess("describer");
      announce("Invite code accepted. You can now create and review projects.");
      window.dispatchEvent(new Event(ACCESS_EVENT));
    } catch {
      setError("The code could not be sent. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (access === "loading" || access === "unknown") return null;
  if (access === "describer") {
    return (
      <span className="gn-tag gn-access" data-access="describer">
        Describer
      </span>
    );
  }
  return (
    <>
      <Button
        size="sm"
        variant={compact ? "ghost" : "secondary"}
        aria-haspopup="dialog"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Enter invite code
      </Button>
      {open && (
        <Dialog title="Enter invite code" onClose={() => setOpen(false)}>
          <form className="gn-stack" onSubmit={onSubmit} noValidate>
            <p className="gn-hint" style={{ margin: 0 }}>
              Visitors can open the demo and published clips. An invite code lets you create
              projects, run the analysis and review cues.
            </p>
            <div className="gn-field">
              <label className="gn-label" htmlFor={fieldId}>
                Invite code
              </label>
              <input
                id={fieldId}
                className="gn-input"
                type="password"
                autoComplete="off"
                maxLength={200}
                value={code}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(e) => setCode(e.target.value)}
              />
              {error && (
                <p id={errorId} role="alert" className="gn-st-error">
                  {error}
                </p>
              )}
            </div>
            <div className="gn-row" style={{ justifyContent: "flex-end" }}>
              <Button onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" loading={busy} disabled={busy}>
                Use code
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}

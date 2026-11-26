"use client";

import { useEffect, useRef, useState } from "react";
import { announce, announceAlert } from "../../src/announce";
import { DOWNLOAD_SECONDS } from "../../lib/limits";
import { ListenMode } from "../listen/ListenMode";
import type { PlayableCue } from "../player/player-logic";
import { requestCueFlag } from "../studio/flag-request";
import { Button } from "../ui/Button";
import { blockedCues, canListen, playableCuesForExport } from "./export-logic";
import type { ExportView } from "./export-logic";

interface Links {
  vtt: string;
  sidecar: string;
  mix: string | null;
}

type ListenState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; cues: PlayableCue[]; missing: string[] };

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
 * Export the approved cues as WebVTT and an extended sidecar. The audio mix is optional. The page
 * states the H96 limit and the fallback: browsers do not play a description track natively, so the
 * described video plays in the Booth player (ADR 0015). Export is refused with the reason the server gives.
 */
export function ExportPanel({ projectId }: { projectId: string }) {
  const [includeMix, setIncludeMix] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [links, setLinks] = useState<Links | null>(null);
  const [view, setView] = useState<ExportView | null>(null);
  const [viewFailed, setViewFailed] = useState(false);
  const [listen, setListen] = useState<ListenState>({ status: "idle" });
  // F07: fail closed. Until a describer session is read, treat the viewer as a visitor so the paid
  // mix is never offered on a guess. The server still enforces the real class on export.
  const [isVisitor, setIsVisitor] = useState(true);
  // F06: a listen link lives DOWNLOAD_SECONDS; when that passes the stored url is dead. The timer
  // drops the player back to idle so a stale link is never used. It is cleared on every reset.
  const listenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  function clearListenTimer(): void {
    if (listenTimer.current !== null) {
      clearTimeout(listenTimer.current);
      listenTimer.current = null;
    }
  }

  function expireListenLinks(): void {
    listenTimer.current = null;
    if (!mounted.current) return;
    setListen({ status: "idle" });
    announce("The audio links expired. Reload to listen again.");
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (listenTimer.current !== null) clearTimeout(listenTimer.current);
    };
  }, []);

  useEffect(() => {
    let current = true;
    clearListenTimer();
    setListen({ status: "idle" });
    fetch(`/api/projects/${projectId}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed with status ${res.status}.`);
        return (await res.json()) as ExportView;
      })
      .then((body) => {
        if (current) setView(body);
      })
      .catch(() => {
        if (current) setViewFailed(true);
      });
    return () => {
      current = false;
    };
  }, [projectId]);

  useEffect(() => {
    let current = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return undefined;
        return ((await res.json()) as { session?: { class?: string } }).session?.class;
      })
      .then((value) => {
        if (current) setIsVisitor(value !== "describer");
      })
      .catch(() => {
        if (current) setIsVisitor(true);
      });
    return () => {
      current = false;
    };
  }, []);

  const blocked = view ? blockedCues(view) : [];

  /** Ask for the short-lived audio links only when the listener starts, as the studio does. */
  async function startListening() {
    if (!view) return;
    clearListenTimer();
    setListen({ status: "loading" });
    const urls: Record<string, string> = {};
    try {
      const wanted = view.cues.filter((c) => c.status === "approved" || c.status === "extended");
      // The links are asked for together. A cue whose audio is missing is listed as missing.
      await Promise.all(
        wanted.map(async (cue) => {
          const res = await fetch(`/api/projects/${projectId}/cues/${cue.id}/audio`, {
            cache: "no-store",
          });
          if (res.ok) {
            const body = (await res.json()) as { url: string };
            urls[cue.id] = body.url;
          }
        }),
      );
      if (!mounted.current) return;
      const result = playableCuesForExport(view, urls);
      setListen({ status: "ready", cues: result.cues, missing: result.missing });
      clearListenTimer();
      listenTimer.current = setTimeout(expireListenLinks, DOWNLOAD_SECONDS * 1000);
    } catch {
      setListen({
        status: "error",
        message: "The audio links could not be loaded. Check the connection.",
      });
    }
  }

  /** The flag route enforces who may flag. Its message is announced whether it succeeds or fails. */
  async function flagCue(cueId: string) {
    const result = await requestCueFlag(projectId, cueId);
    if (result.ok) announce(result.message);
    else announceAlert(result.message);
  }

  async function exportNow() {
    setBusy(true);
    setError(null);
    setLinks(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The server allows visitors to export VTT + sidecar, but never the paid mix (BUG-011).
        body: JSON.stringify({ includeMix: includeMix && !isVisitor }),
      });
      if (!res.ok) {
        const message = await failureText(res);
        setError(message);
        announceAlert(message);
        return;
      }
      setLinks((await res.json()) as Links);
      announce("Export ready. Download links last 5 minutes.");
    } catch {
      const message = "The export could not be made. Check the connection and try again.";
      setError(message);
      announceAlert(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gn-xp">
      <div className="gn-xp-head">
        <h1 className="gn-headline" style={{ margin: 0 }}>
          Export
        </h1>
        <p className="gn-hint" style={{ margin: 0 }}>
          Browsers do not play a description track by themselves (W3C H96). The fallback is the
          Booth player for this video, which pauses for extended descriptions and shows a
          transcript. Download links last 5 minutes.
        </p>
      </div>

      {blocked.length > 0 && (
        <section aria-labelledby="blocked-heading" className="gn-xp-blocked">
          <h2 id="blocked-heading" className="gn-st-h2">
            Export is turned off
          </h2>
          <p>
            Export is turned off while these approved cues are not placed. Fix each cue in the
            studio, then come back here to export.
          </p>
          <ul>
            {blocked.map((c) => (
              <li key={c.id}>
                <span className="gn-xp-cue">{c.text}</span>{" "}
                <span className="gn-st-muted">{c.reason}</span>
              </li>
            ))}
          </ul>
          <div>
            <a href={`/app/${projectId}`} className="gn-button gn-button--sm">
              Fix in the studio
            </a>
          </div>
        </section>
      )}
      {view === null && !viewFailed && (
        <p className="gn-hint">Loading the placement of the cues.</p>
      )}
      {viewFailed && (
        <p className="gn-hint">
          The placement of the cues could not be read. The server checks it when you export.
        </p>
      )}

      {view !== null && canListen(view) && (
        <section aria-labelledby="xp-listen-heading" className="gn-panel gn-stack">
          <h2 id="xp-listen-heading" className="gn-st-h2">
            Listen
          </h2>
          {listen.status === "idle" && (
            <div className="gn-stack">
              <p className="gn-st-muted">
                Plays the video with each approved cue&apos;s rendered speech, captions and a
                transcript.
              </p>
              <div>
                <Button variant="primary" onClick={() => void startListening()}>
                  Listen to the described track
                </Button>
              </div>
            </div>
          )}
          {listen.status === "loading" && <p>Loading audio links.</p>}
          {listen.status === "error" && (
            <p role="alert" className="gn-st-error">
              {listen.message}
            </p>
          )}
          {listen.status === "ready" && (
            <ListenMode
              videoUrl={view.videoUrl ?? null}
              cues={listen.cues}
              missing={listen.missing.length}
              onFlag={(cueId) => void flagCue(cueId)}
            />
          )}
        </section>
      )}

      <div className="gn-xp-grid">
        <section aria-labelledby="files-heading" className="gn-panel gn-stack">
          <h2 id="files-heading" className="gn-st-h2">
            Files
          </h2>
          <ul className="gn-xp-files">
            <li>
              <span className="gn-mono gn-xp-ext">.vtt</span>
              <span>
                <strong>WebVTT descriptions track</strong>
                <span className="gn-st-muted"> The approved and extended cues, in order.</span>
              </span>
            </li>
            <li>
              <span className="gn-mono gn-xp-ext">.json</span>
              <span>
                <strong>Extended pauses sidecar</strong>
                <span className="gn-st-muted"> Where the video pauses, and for how long.</span>
              </span>
            </li>
            <li data-optional="true">
              <span className="gn-mono gn-xp-ext">.m4a</span>
              <span>
                <strong>Audio mix (optional)</strong>
                <span className="gn-st-muted"> Rendered speech mixed with the original audio.</span>
              </span>
            </li>
          </ul>
          <label className="gn-xp-check">
            <input
              type="checkbox"
              checked={includeMix}
              disabled={isVisitor}
              onChange={(e) => setIncludeMix(e.target.checked)}
            />
            Include the audio mix (describers only, uses one generation from the daily cap)
          </label>
          {isVisitor && (
            <p className="gn-hint" role="note">
              You can download the WebVTT and sidecar. The audio mix needs an invite.{" "}
              <a href="/app" className="gn-link">
                Get an invite code
              </a>
            </p>
          )}
          <div>
            <Button
              variant="primary"
              size="lg"
              disabled={busy || blocked.length > 0}
              loading={busy}
              onClick={() => void exportNow()}
            >
              Export WebVTT and sidecar
            </Button>
          </div>
          {error && (
            <p role="alert" className="gn-st-error">
              {error}
            </p>
          )}
          {links && (
            <ul className="gn-xp-links">
              <li>
                <a href={links.vtt} className="gn-button gn-button--sm">
                  WebVTT file
                </a>
              </li>
              <li>
                <a href={links.sidecar} className="gn-button gn-button--sm">
                  Extended pauses (sidecar, JSON)
                </a>
              </li>
              {links.mix && (
                <li>
                  <a href={links.mix} className="gn-button gn-button--sm">
                    Audio mix
                  </a>
                </li>
              )}
            </ul>
          )}
        </section>

        <aside aria-labelledby="xp-notes" className="gn-panel gn-stack">
          <h2 id="xp-notes" className="gn-st-h2">
            Before you publish
          </h2>
          <ul className="gn-plain-list">
            <li>
              Exports hold exactly the approved and extended cues. Drafts and rejected cues never
              appear.
            </li>
            <li>Each extended cue pauses the video. Check the pauses in Listen mode.</li>
            <li>
              This export supports a WCAG 1.2.5 workflow. It does not certify that the video
              conforms.
            </li>
          </ul>
          <a href={`/app/${projectId}`} className="gn-link">
            Open the studio to listen
          </a>
        </aside>
      </div>
    </div>
  );
}

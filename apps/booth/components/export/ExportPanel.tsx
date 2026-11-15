"use client";

import { useEffect, useState } from "react";
import { announce, announceAlert } from "../../src/announce";
import { Button } from "../ui/Button";
import { blockedCues } from "./export-logic";
import type { ExportView } from "./export-logic";

interface Links {
  vtt: string;
  sidecar: string;
  mix: string | null;
}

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

  useEffect(() => {
    let current = true;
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

  const blocked = view ? blockedCues(view) : [];

  async function exportNow() {
    setBusy(true);
    setError(null);
    setLinks(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeMix }),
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
      setError("The export could not be made. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gn-stack">
      <p>
        <a href={`/app/${projectId}`} className="gn-link">
          Back to the studio
        </a>
      </p>
      <h1 className="gn-headline" style={{ margin: 0 }}>
        Export
      </h1>
      <p className="gn-hint">
        Browsers do not play a description track by themselves (W3C H96). The fallback is the Booth
        player for this video, which pauses for extended descriptions and shows a transcript.
        Download links last 5 minutes.
      </p>
      <p>
        <a href={`/app/${projectId}#listen-heading`} className="gn-link">
          Open Listen mode in the studio
        </a>
      </p>
      {blocked.length > 0 && (
        <section aria-labelledby="blocked-heading" className="gn-stack">
          <h2 id="blocked-heading" className="gn-headline" style={{ margin: 0 }}>
            Export is turned off
          </h2>
          <p>
            Export is turned off while these approved cues are not placed. Fix each cue in the
            studio, then come back here to export.
          </p>
          <ul>
            {blocked.map((c) => (
              <li key={c.id}>
                {c.text} {c.reason}
              </li>
            ))}
          </ul>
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
      <label className="gn-row">
        <input
          type="checkbox"
          checked={includeMix}
          onChange={(e) => setIncludeMix(e.target.checked)}
        />
        Include the audio mix (describers only, uses one generation from the daily cap)
      </label>
      <div>
        <Button
          variant="primary"
          disabled={busy || blocked.length > 0}
          onClick={() => void exportNow()}
        >
          Export WebVTT and sidecar
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {links && (
        <ul>
          <li>
            <a href={links.vtt} className="gn-link">
              WebVTT file
            </a>
          </li>
          <li>
            <a href={links.sidecar} className="gn-link">
              Extended pauses (sidecar, JSON)
            </a>
          </li>
          {links.mix && (
            <li>
              <a href={links.mix} className="gn-link">
                Audio mix
              </a>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

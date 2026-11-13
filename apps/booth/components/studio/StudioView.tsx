"use client";

import { useEffect, useState } from "react";
import { AnalysisProgress } from "../progress/AnalysisProgress";

interface StudioProject {
  id: string;
  title: string;
  state: string;
  durationMs: number;
  cast?: string[];
  voiceId?: string;
  speakingRate?: number;
}

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; project: StudioProject; cueCount: number };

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
 * The studio shell for one project. It reads the project and its cues from the server. Analysis
 * progress, the timeline and the cue review panel are built by BS-T06, BS-T07 and BS-T08.
 */
export function StudioView({ projectId }: { projectId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) setLoad({ status: "error", message: await failureText(res) });
          return;
        }
        const body = (await res.json()) as { project: StudioProject; cues: unknown[] };
        if (!cancelled) {
          setLoad({ status: "ready", project: body.project, cueCount: body.cues.length });
        }
      } catch {
        if (!cancelled) {
          setLoad({
            status: "error",
            message: "The project could not be loaded. Check the connection.",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  return (
    <div className="gn-stack">
      <p>
        <a href="/app" className="gn-link">
          Back to projects
        </a>
      </p>
      {load.status === "loading" && <p>Loading project.</p>}
      {load.status === "error" && <p role="alert">{load.message}</p>}
      {load.status === "ready" && (
        <>
          <h1 className="gn-headline" style={{ margin: 0 }}>
            {load.project.title}
          </h1>
          <dl className="gn-stack">
            <div>
              <dt>State</dt>
              <dd>{load.project.state}</dd>
            </div>
            <div>
              <dt>Clip length</dt>
              <dd>
                {load.project.durationMs > 0
                  ? `${Math.round(load.project.durationMs / 1000)} s`
                  : "Known after analysis"}
              </dd>
            </div>
            <div>
              <dt>Cast</dt>
              <dd>
                {load.project.cast && load.project.cast.length > 0
                  ? load.project.cast.join(", ")
                  : "None listed"}
              </dd>
            </div>
            <div>
              <dt>Cues</dt>
              <dd>{load.cueCount}</dd>
            </div>
          </dl>
          <AnalysisProgress projectId={projectId} />
          <p className="gn-hint">
            Planned, not built yet: the timeline (BS-T07) and the cue review panel (BS-T08).
          </p>
        </>
      )}
    </div>
  );
}

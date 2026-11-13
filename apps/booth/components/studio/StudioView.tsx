"use client";

import { useCallback, useEffect, useState } from "react";
import { AnalysisProgress } from "../progress/AnalysisProgress";
import { CueList } from "../cues/CueList";
import type { CueView } from "../cues/CueList";
import { ReviewPanel } from "../cues/ReviewPanel";
import { SettingsForm } from "../settings/SettingsForm";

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
  | {
      status: "ready";
      project: StudioProject;
      cues: CueView[];
      voices: string[];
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
 * The studio for one project: analysis progress, the cue list with the review panel, and the voice
 * and rate settings. The timeline (BS-T07 component) joins the page with the schedule (BS-T09).
 */
export function StudioView({ projectId }: { projectId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
      if (!res.ok) {
        setLoad({ status: "error", message: await failureText(res) });
        return;
      }
      const body = (await res.json()) as {
        project: StudioProject;
        cues: CueView[];
        voices: string[];
      };
      setLoad({ status: "ready", project: body.project, cues: body.cues, voices: body.voices });
      setSelectedId((current) =>
        current !== null && body.cues.some((c) => c.id === current)
          ? current
          : (body.cues[0]?.id ?? null),
      );
    } catch {
      setLoad({
        status: "error",
        message: "The project could not be loaded. Check the connection.",
      });
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const selected = load.status === "ready" ? load.cues.find((c) => c.id === selectedId) : undefined;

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
          </dl>
          <AnalysisProgress projectId={projectId} />
          <section aria-labelledby="cues-heading" className="gn-stack">
            <h2 id="cues-heading" className="gn-headline" style={{ margin: 0 }}>
              Cues
            </h2>
            <CueList cues={load.cues} selectedId={selectedId} onSelect={setSelectedId} />
            {selected && (
              <ReviewPanel projectId={projectId} cue={selected} onChanged={() => void reload()} />
            )}
          </section>
          <section aria-labelledby="settings-heading" className="gn-stack">
            <h2 id="settings-heading" className="gn-headline" style={{ margin: 0 }}>
              Voice and rate
            </h2>
            <SettingsForm
              projectId={projectId}
              voices={load.voices}
              voiceId={load.project.voiceId}
              speakingRate={load.project.speakingRate}
              onSaved={() => void reload()}
            />
          </section>
          <p className="gn-hint">
            Planned, not built yet: the timeline on this page (BS-T07 component, mounted in BS-T09)
            and the speech map (BS-T09).
          </p>
        </>
      )}
    </div>
  );
}

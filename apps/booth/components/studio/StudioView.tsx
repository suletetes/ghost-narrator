"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnalysisProgress } from "../progress/AnalysisProgress";
import { CueList } from "../cues/CueList";
import { ReviewPanel } from "../cues/ReviewPanel";
import { SettingsForm } from "../settings/SettingsForm";
import { SpeechMap } from "../speech/SpeechMap";
import { Timeline } from "../timeline/Timeline";
import { Button } from "../ui/Button";
import { Player } from "../player/Player";
import type { PlayableCue } from "../player/player-logic";
import { announce } from "../../src/announce";
import { frameRateOf, playableCues, timelineBlocks } from "./studio-model";
import type { StudioData } from "./studio-model";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | ({ status: "ready"; voices: string[] } & StudioData);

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
 * The studio for one project: analysis progress, the timeline, the cue list with the review panel,
 * Listen mode (the player with captions and a transcript), and the voice and rate settings.
 */
export function StudioView({ projectId }: { projectId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listen, setListen] = useState<ListenState>({ status: "idle" });

  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
      if (!res.ok) {
        setLoad({ status: "error", message: await failureText(res) });
        return;
      }
      const body = (await res.json()) as StudioData & { voices: string[] };
      setLoad({ status: "ready", ...body });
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
  const blocks = useMemo(() => (load.status === "ready" ? timelineBlocks(load) : []), [load]);

  async function startListening() {
    if (load.status !== "ready") return;
    setListen({ status: "loading" });
    const urls: Record<string, string> = {};
    try {
      const wanted = load.cues.filter((c) => c.status === "approved" || c.status === "extended");
      for (const cue of wanted) {
        const res = await fetch(`/api/projects/${projectId}/cues/${cue.id}/audio`, {
          cache: "no-store",
        });
        if (res.ok) {
          const body = (await res.json()) as { url: string };
          urls[cue.id] = body.url;
        }
      }
      const result = playableCues(load, urls);
      setListen({ status: "ready", cues: result.cues, missing: result.missing });
    } catch {
      setListen({
        status: "error",
        message: "The audio links could not be loaded. Check the connection.",
      });
    }
  }

  async function flagCue(cueId: string) {
    const res = await fetch(`/api/projects/${projectId}/cues/${cueId}/flag`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idempotencyKey: globalThis.crypto.randomUUID() }),
    });
    if (!res.ok) {
      announce(await failureText(res));
      return;
    }
    announce("Cue flagged for review. Its status did not change.");
  }

  const rateInfo = load.status === "ready" ? frameRateOf(load.project) : null;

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
          </dl>
          <AnalysisProgress projectId={projectId} />

          <section aria-labelledby="timeline-heading" className="gn-stack">
            <h2 id="timeline-heading" className="gn-headline" style={{ margin: 0 }}>
              Timeline
            </h2>
            {load.project.durationMs > 0 && rateInfo ? (
              <>
                {rateInfo.assumed && (
                  <p className="gn-hint">
                    The frame rate is not recorded, so frame numbers assume 30 per second.
                  </p>
                )}
                <Timeline
                  durationMs={load.project.durationMs}
                  rate={rateInfo.rate}
                  blocks={blocks}
                  shotStarts={load.timeline.shots.map((s) => s.start)}
                  onSelect={(block) => {
                    const cueId = block.id.startsWith("cue-")
                      ? block.id.slice(4)
                      : block.id.startsWith("pause-")
                        ? block.id.slice(6)
                        : null;
                    if (cueId) setSelectedId(cueId);
                  }}
                />
              </>
            ) : (
              <p>The timeline appears after the clip is analyzed.</p>
            )}
          </section>

          {load.project.durationMs > 0 && (
            <SpeechMap projectId={projectId} data={load} onSaved={() => void reload()} />
          )}

          <section aria-labelledby="cues-heading" className="gn-stack">
            <h2 id="cues-heading" className="gn-headline" style={{ margin: 0 }}>
              Cues
            </h2>
            <CueList cues={load.cues} selectedId={selectedId} onSelect={setSelectedId} />
            {selected && (
              <ReviewPanel projectId={projectId} cue={selected} onChanged={() => void reload()} />
            )}
          </section>

          <section aria-labelledby="listen-heading" className="gn-stack">
            <h2 id="listen-heading" className="gn-headline" style={{ margin: 0 }}>
              Listen
            </h2>
            {listen.status === "idle" && (
              <div>
                <Button onClick={() => void startListening()}>Listen to the described track</Button>
              </div>
            )}
            {listen.status === "loading" && <p>Loading audio links.</p>}
            {listen.status === "error" && <p role="alert">{listen.message}</p>}
            {listen.status === "ready" && (
              <>
                {listen.missing.length > 0 && (
                  <p role="alert">
                    Audio is not in storage for {listen.missing.length} cue(s), so they are skipped.
                  </p>
                )}
                {load.videoUrl ? (
                  <Player videoUrl={load.videoUrl} cues={listen.cues} />
                ) : (
                  <p>No video is stored for this project yet.</p>
                )}
                <h3 className="gn-subtitle">Flag a cue for review</h3>
                <ul>
                  {listen.cues.map((c) => (
                    <li key={c.id}>
                      <Button size="sm" onClick={() => void flagCue(c.id)}>
                        Flag {c.text}
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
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
        </>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnalysisProgress } from "../progress/AnalysisProgress";
import { CueList, placementOf, placementText } from "../cues/CueList";
import { ReviewPanel } from "../cues/ReviewPanel";
import { SettingsForm } from "../settings/SettingsForm";
import { SpeechMap } from "../speech/SpeechMap";
import { Timeline } from "../timeline/Timeline";
import { formatMs } from "../timeline/model";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Skeleton } from "../ui/Skeleton";
import { ListenMode } from "../listen/ListenMode";
import type { PlayableCue } from "../player/player-logic";
import { announce, announceAlert } from "../../src/announce";
import { requestCueFlag } from "./flag-request";
import { ProjectBar } from "./ProjectBar";
import { frameRateOf, isUnplaced, playableCues, timelineBlocks } from "./studio-model";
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

type Pane = "cues" | "player" | "inspect";
const PANE_LABEL: Record<Pane, string> = { cues: "Cues", player: "Player", inspect: "Inspector" };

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
 * The studio for one project, laid out as the S05 cue review workspace: cue list on the left,
 * player and timeline in the middle, the cue inspector on the right. Below 1024 px the panes become
 * tabs (S15). A project with no cues yet shows the analysis stages in the middle (S04).
 */
export function StudioView({ projectId }: { projectId: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listen, setListen] = useState<ListenState>({ status: "idle" });
  const [listening, setListening] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pane, setPane] = useState<Pane>("cues");
  // A reload that fails keeps the last good view and shows this message above it.
  const [reloadError, setReloadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
      if (!res.ok) {
        const message = await failureText(res);
        setLoad((prev) => (prev.status === "ready" ? prev : { status: "error", message }));
        setReloadError(message);
        return;
      }
      const body = (await res.json()) as StudioData & { voices: string[] };
      setReloadError(null);
      setLoad({ status: "ready", ...body });
      setSelectedId((current) =>
        current !== null && body.cues.some((c) => c.id === current)
          ? current
          : (body.cues[0]?.id ?? null),
      );
    } catch {
      const message = "The project could not be loaded. Check the connection.";
      setLoad((prev) => (prev.status === "ready" ? prev : { status: "error", message }));
      setReloadError(message);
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
    const result = await requestCueFlag(projectId, cueId);
    if (result.ok) announce(result.message);
    else announceAlert(result.message);
  }

  function selectCue(id: string) {
    setSelectedId(id);
    if (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 1024px)").matches)
      setPane("inspect");
  }

  if (load.status !== "ready") {
    return (
      <div className="gn-st">
        <ProjectBar projectId={projectId} title={null} active="studio" />
        <div className="gn-st-state">
          {load.status === "loading" && (
            <div className="gn-stack" style={{ maxWidth: "40rem" }}>
              <p>Loading project.</p>
              <Skeleton height="1.25rem" width="60%" label="Loading project" />
              <Skeleton height="8rem" label="Loading timeline" />
            </div>
          )}
          {load.status === "error" && (
            <div className="gn-panel gn-stack" style={{ maxWidth: "40rem" }}>
              <p role="alert" className="gn-st-error">
                {load.message}
              </p>
              <div className="gn-row">
                <Button variant="primary" onClick={() => void reload()}>
                  Try again
                </Button>
                <a href="/app" className="gn-button">
                  Back to projects
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const rateInfo = frameRateOf(load.project);
  const analyzed = load.project.durationMs > 0;
  const counts = {
    total: load.cues.length,
    placed: load.cues.filter((c) => placementOf(c, load.schedule) === "placed").length,
    extended: load.cues.filter((c) => c.status === "extended").length,
    unplaced: load.cues.filter((c) => isUnplaced(c, load.schedule)).length,
    draft: load.cues.filter((c) => c.status === "draft").length,
    rejected: load.cues.filter((c) => c.status === "rejected").length,
  };
  const firstUnplaced = load.cues.find((c) => isUnplaced(c, load.schedule));
  const selectedIndex = selected ? load.cues.indexOf(selected) : -1;
  const reviewing = load.cues.length > 0;

  return (
    <div className="gn-st">
      <ProjectBar
        projectId={projectId}
        title={load.project.title}
        active="studio"
        listening={listening}
        onListen={() => {
          setListening((v) => !v);
          setPane("player");
        }}
        onSettings={() => setSettingsOpen(true)}
      />

      {reloadError && (
        <div className="gn-st-reload" role="alert">
          <span>{reloadError} The view below may be out of date.</span>
          <Button size="sm" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      )}
      {load.scheduleError && (
        <div className="gn-st-reload" role="alert">
          <span>
            The schedule could not be computed ({load.scheduleError.code}:{" "}
            {load.scheduleError.message}). No cue is shown as placed. Check the speech map and the
            cues, or run the analysis again.
          </span>
        </div>
      )}
      <div className="gn-st-summary" role="status" aria-live="polite">
        <div className="gn-st-summary-counts">
          <span className="gn-st-strong">{counts.total} cues.</span>
          <span>{counts.placed} Placed</span>
          <span aria-hidden="true">·</span>
          <span className="gn-st-accent">{counts.extended} Extended</span>
          <span aria-hidden="true">·</span>
          <span className={counts.unplaced > 0 ? "gn-st-danger" : undefined}>
            {counts.unplaced} Unplaced
          </span>
          <span aria-hidden="true">·</span>
          <span>{counts.draft} Draft</span>
          <span aria-hidden="true">·</span>
          <span className="gn-st-muted">{counts.rejected} Rejected</span>
          {counts.unplaced > 0 ? (
            <span className="gn-st-danger">
              Export is blocked until every Unplaced cue is resolved.
            </span>
          ) : counts.total > 0 && counts.draft === 0 ? (
            <span className="gn-st-success">Ready to export.</span>
          ) : null}
        </div>
        <div className="gn-st-summary-meta gn-mono">
          <span>{load.project.state}</span>
          <span aria-hidden="true">·</span>
          <span>
            {analyzed ? formatMs(load.project.durationMs) : "Length known after analysis"}
          </span>
          {load.project.cast && load.project.cast.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Cast: {load.project.cast.join(", ")}</span>
            </>
          )}
          {firstUnplaced && (
            <button
              type="button"
              className="gn-link gn-st-goto"
              onClick={() => selectCue(firstUnplaced.id)}
            >
              Go to cue {load.cues.indexOf(firstUnplaced) + 1}
            </button>
          )}
        </div>
      </div>

      <div className="gn-studio-tabs" role="tablist" aria-label="Studio panes">
        {(Object.keys(PANE_LABEL) as Pane[]).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={pane === p}
            onClick={() => setPane(p)}
          >
            {PANE_LABEL[p]}
          </button>
        ))}
      </div>

      <div className="gn-st-layout">
        <aside
          className="gn-studio-pane gn-st-pane gn-st-pane--left"
          aria-label="Cue list"
          data-active={pane === "cues"}
        >
          <CueList
            cues={load.cues}
            selectedId={selectedId}
            onSelect={selectCue}
            schedule={load.schedule}
          />
          <p className="gn-st-panefoot gn-mono">
            {reviewing ? "Select a cue to review it." : "Cues appear here after analysis."}
          </p>
        </aside>

        <section
          className="gn-studio-pane gn-st-pane gn-st-pane--center"
          aria-label="Player and timeline"
          data-active={pane === "player"}
        >
          {listening ? (
            <section aria-labelledby="listen-heading" className="gn-st-section">
              <h2 id="listen-heading" className="gn-st-h2">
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
                  videoUrl={load.videoUrl}
                  cues={listen.cues}
                  missing={listen.missing.length}
                  onFlag={(cueId) => void flagCue(cueId)}
                />
              )}
            </section>
          ) : reviewing ? (
            <div className="gn-st-stage">
              <div className="gn-st-frame">
                <div className="gn-st-frame-bar gn-mono">
                  <span>{load.project.title}</span>
                  <span className="gn-tag">{selected?.shotId ?? "No shot"}</span>
                </div>
                <div className="gn-st-frame-body">
                  {load.videoUrl ? (
                    <video src={load.videoUrl} controls preload="metadata" className="gn-st-video">
                      <track kind="captions" />
                    </video>
                  ) : (
                    <p className="gn-st-muted">
                      No video is stored for this project, so the frame is not shown.
                    </p>
                  )}
                </div>
              </div>
              {selected && (
                <div className="gn-st-current">
                  <span className="gn-tag gn-st-current-tag">
                    Cue {selectedIndex + 1} · {selected.status}
                  </span>
                  <p>{selected.text}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="gn-st-section">
              <AnalysisProgress projectId={projectId} onFinished={() => void reload()} />
            </div>
          )}

          <section aria-labelledby="timeline-heading" className="gn-st-section gn-st-timeline">
            <h2 id="timeline-heading" className="gn-visually-hidden">
              Timeline
            </h2>
            {analyzed ? (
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
                  selectedBlockId={selectedId ? `cue-${selectedId}` : undefined}
                  onSelect={(block) => {
                    const cueId = block.id.startsWith("cue-")
                      ? block.id.slice(4)
                      : block.id.startsWith("pause-")
                        ? block.id.slice(6)
                        : null;
                    if (cueId) selectCue(cueId);
                  }}
                />
              </>
            ) : (
              <p className="gn-st-empty">The timeline appears after the clip is analyzed.</p>
            )}
          </section>

          {analyzed && (
            <details className="gn-st-details">
              <summary>Speech map</summary>
              <SpeechMap
                projectId={projectId}
                data={load}
                onSaved={() => void reload()}
                onStale={() => void reload()}
              />
            </details>
          )}
        </section>

        <aside
          className="gn-studio-pane gn-st-pane gn-st-pane--right"
          aria-label="Cue inspector"
          data-active={pane === "inspect"}
        >
          {selected ? (
            <ReviewPanel
              key={selected.id}
              projectId={projectId}
              cue={selected}
              number={selectedIndex + 1}
              windowText={placementText(selected, load.schedule).replace(/^Window /, "")}
              unplaced={isUnplaced(selected, load.schedule)}
              instructionFlagged={(load.instructionFlaggedCueIds ?? []).includes(selected.id)}
              onChanged={() => void reload()}
            />
          ) : (
            <p className="gn-st-empty">No cue selected.</p>
          )}
          {reviewing && (
            <details className="gn-st-details">
              <summary>Analysis</summary>
              <AnalysisProgress projectId={projectId} onFinished={() => void reload()} />
            </details>
          )}
        </aside>
      </div>

      {settingsOpen && (
        <Dialog title="Voice and rate" onClose={() => setSettingsOpen(false)}>
          <SettingsForm
            projectId={projectId}
            voices={load.voices}
            voiceId={load.project.voiceId}
            speakingRate={load.project.speakingRate}
            onSaved={() => {
              setSettingsOpen(false);
              void reload();
            }}
          />
        </Dialog>
      )}
    </div>
  );
}

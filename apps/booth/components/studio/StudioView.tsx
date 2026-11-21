"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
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
import { DOWNLOAD_SECONDS } from "../../lib/limits";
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
const PANE_ORDER: Pane[] = ["cues", "player", "inspect"];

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
  // F07: fail closed. Until a describer session is read, treat the viewer as a visitor so no
  // privileged control is offered on a guess. The server still enforces the real class.
  const [isVisitor, setIsVisitor] = useState(true);

  const tabsBase = useId();
  const tabRefs = useRef<Record<Pane, HTMLButtonElement | null>>({
    cues: null,
    player: null,
    inspect: null,
  });
  const panelRefs = useRef<Record<Pane, HTMLElement | null>>({
    cues: null,
    player: null,
    inspect: null,
  });
  // Set when the focused node lives in a pane that is about to hide. The pane effect then moves
  // focus into the newly shown pane, so keyboard focus is never stranded on a display:none node.
  const pendingFocus = useRef<Pane | null>(null);
  // F06: audio links are short lived, so forget them when the cues or their version change.
  const cueSignature = useRef<string | null>(null);
  // F06: a listen link lives DOWNLOAD_SECONDS; when that passes the stored url is dead. The timer
  // drops the player back to idle so a stale link is never used. It is cleared on every reset.
  const listenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  // F05: overlapping reloads are common after a save. Only the newest response may update state.
  const reloadGeneration = useRef(0);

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
    setListening(false);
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

  function paneFromNode(node: Element | null): Pane | null {
    let current = node;
    while (current) {
      const value = current.getAttribute("data-pane");
      if (value === "cues" || value === "player" || value === "inspect") return value;
      current = current.parentElement;
    }
    return null;
  }

  function switchPane(next: Pane) {
    if (next === pane) return;
    const active = document.activeElement;
    const from = paneFromNode(active instanceof Element ? active : null);
    if (from !== null && from !== next) pendingFocus.current = next;
    setPane(next);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = PANE_ORDER.length - 1;
    let next = -1;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next < 0) return;
    event.preventDefault();
    const target = PANE_ORDER[next];
    if (target === undefined) return;
    switchPane(target);
    tabRefs.current[target]?.focus();
  }

  useEffect(() => {
    if (pendingFocus.current === pane) {
      pendingFocus.current = null;
      panelRefs.current[pane]?.focus();
    }
  }, [pane]);

  const reload = useCallback(async () => {
    const generation = ++reloadGeneration.current;
    try {
      const res = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
      if (!res.ok) {
        const message = await failureText(res);
        if (generation !== reloadGeneration.current) return;
        setLoad((prev) => (prev.status === "ready" ? prev : { status: "error", message }));
        setReloadError(message);
        return;
      }
      const body = (await res.json()) as StudioData & { voices: string[] };
      if (generation !== reloadGeneration.current) return;
      // A transition changes the cue set or a version, and previously fetched audio links expire.
      // Drop listen state so the player never shows cues or links from the old set.
      const signature = `${body.timeline.version}|${body.cues.map((c) => `${c.id}:${c.version}`).join(",")}`;
      if (cueSignature.current !== null && cueSignature.current !== signature) {
        clearListenTimer();
        setListen({ status: "idle" });
        setListening(false);
      }
      cueSignature.current = signature;
      setReloadError(null);
      setLoad({ status: "ready", ...body });
      setSelectedId((current) =>
        current !== null && body.cues.some((c) => c.id === current)
          ? current
          : (body.cues[0]?.id ?? null),
      );
    } catch {
      if (generation !== reloadGeneration.current) return;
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
    clearListenTimer();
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
      if (!mounted.current) return;
      const result = playableCues(load, urls);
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

  async function flagCue(cueId: string) {
    const result = await requestCueFlag(projectId, cueId);
    if (result.ok) announce(result.message);
    else announceAlert(result.message);
  }

  function selectCue(id: string) {
    setSelectedId(id);
    if (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 1024px)").matches)
      switchPane("inspect");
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
          clearListenTimer();
          setListening((v) => !v);
          switchPane("player");
        }}
        onSettings={isVisitor ? undefined : () => setSettingsOpen(true)}
      />

      {reloadError && (
        <div className="gn-st-reload" role="alert">
          <span>{reloadError} The view below may be out of date.</span>
          <Button size="sm" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      )}
      {isVisitor && (
        <div className="gn-st-reload" role="note">
          <span>Invite required to change cues or settings. You can still read and listen.</span>{" "}
          <a href="/app" className="gn-link">
            Get an invite code
          </a>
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
        {PANE_ORDER.map((p, index) => (
          <button
            key={p}
            ref={(el) => {
              tabRefs.current[p] = el;
            }}
            type="button"
            role="tab"
            id={`${tabsBase}-tab-${p}`}
            aria-selected={pane === p}
            aria-controls={`${tabsBase}-panel-${p}`}
            tabIndex={pane === p ? 0 : -1}
            onClick={() => switchPane(p)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            {PANE_LABEL[p]}
          </button>
        ))}
      </div>

      <div className="gn-st-layout">
        <aside
          ref={(el) => {
            panelRefs.current.cues = el;
          }}
          className="gn-studio-pane gn-st-pane gn-st-pane--left"
          role="tabpanel"
          id={`${tabsBase}-panel-cues`}
          aria-labelledby={`${tabsBase}-tab-cues`}
          tabIndex={0}
          data-pane="cues"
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
          ref={(el) => {
            panelRefs.current.player = el;
          }}
          className="gn-studio-pane gn-st-pane gn-st-pane--center"
          role="tabpanel"
          id={`${tabsBase}-panel-player`}
          aria-labelledby={`${tabsBase}-tab-player`}
          tabIndex={0}
          data-pane="player"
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
                key={load.timeline.version}
                projectId={projectId}
                data={load}
                onSaved={() => void reload()}
                onStale={() => void reload()}
              />
            </details>
          )}
        </section>

        <aside
          ref={(el) => {
            panelRefs.current.inspect = el;
          }}
          className="gn-studio-pane gn-st-pane gn-st-pane--right"
          role="tabpanel"
          id={`${tabsBase}-panel-inspect`}
          aria-labelledby={`${tabsBase}-tab-inspect`}
          tabIndex={0}
          data-pane="inspect"
          data-active={pane === "inspect"}
        >
          {isVisitor ? (
            <div className="gn-panel gn-stack" role="note">
              <p style={{ margin: 0 }}>
                Invite required to review or change cues. You can still read and listen.
              </p>
              <a href="/app" className="gn-link">
                Get an invite code
              </a>
            </div>
          ) : selected ? (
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

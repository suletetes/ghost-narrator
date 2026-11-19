"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StageRecord } from "@ghost-narrator/worker";
import { POLL_INTERVAL_MS } from "../../lib/limits";
import { announce, announceAlert } from "../../src/announce";
import { Button } from "../ui/Button";
import { StageList } from "./StageList";

interface RunView {
  active: boolean;
  cancelRequested: boolean;
}

/** Turns a failed response into "CODE: message". Never shows a raw body or a stack trace. */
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
 * Start, retry and cancel the analysis run, and show its stages. While a stage is running, the
 * stage list is read every 2 seconds (A-39).
 */
export function AnalysisProgress({
  projectId,
  onFinished,
}: {
  projectId: string;
  /** Called once when a run this view saw active has ended, so the studio can load the new cues. */
  onFinished?: (() => void) | undefined;
}) {
  const [stages, setStages] = useState<StageRecord[] | null>(null);
  const [run, setRun] = useState<RunView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const readStages = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/analysis`, { cache: "no-store" });
      if (!res.ok) {
        setError(await failureText(res));
        return;
      }
      const body = (await res.json()) as { stages: StageRecord[]; run?: RunView };
      setStages(body.stages);
      if (body.run !== undefined) setRun(body.run);
      setError(null);
    } catch {
      setError("Analysis progress could not be read. Check the connection.");
    }
  }, [projectId]);

  useEffect(() => {
    void readStages();
  }, [readStages]);

  const running = stages?.some((s) => s.state === "running") ?? false;
  const starting = run?.active === true && !running && stages?.every((s) => s.state !== "running");
  const polling = running || run?.active === true;

  // A run seen active that is now over: tell the studio once, so new cues and the clip length show.
  const wasActive = useRef(false);
  useEffect(() => {
    if (run?.active === true) {
      wasActive.current = true;
    } else if (run !== null && wasActive.current) {
      wasActive.current = false;
      onFinished?.();
    }
  }, [run, onFinished]);

  useEffect(() => {
    if (!polling) return;
    const timer = window.setInterval(() => void readStages(), POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [polling, readStages]);

  async function send(path: string, body?: unknown) {
    setError(null);
    try {
      const init: RequestInit =
        body === undefined
          ? { method: "POST" }
          : {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            };
      const res = await fetch(`/api/projects/${projectId}/${path}`, init);
      if (!res.ok) {
        const message = await failureText(res);
        setError(message);
        announceAlert(message);
        return;
      }
      const data = (await res.json()) as { run: RunView };
      setRun(data.run);
      announce(path === "analyze/cancel" ? "Cancel requested." : "Analysis started.");
      await readStages();
    } catch {
      const message = "The request could not be sent. Check the connection and try again.";
      setError(message);
      announceAlert(message);
    }
  }

  const failedOrCancelled =
    stages?.some((s) => s.state === "failed" || s.state === "cancelled") ?? false;
  const allDone = stages !== null && stages.every((s) => s.state === "done");

  return (
    <section aria-labelledby={`analysis-${projectId}`} className="gn-analysis">
      <h2 id={`analysis-${projectId}`} className="gn-st-h2">
        Analysis
      </h2>
      {error && (
        <p role="alert" className="gn-st-error">
          {error}
        </p>
      )}
      {stages === null && !error && <p>Loading analysis progress.</p>}
      {stages !== null && <StageList stages={stages} />}
      {starting && <p>Waiting for the worker to report progress.</p>}
      {run?.cancelRequested && running && (
        <p>Cancel requested. The run stops at the next shot or card.</p>
      )}
      <div className="gn-row">
        {!running && !allDone && !failedOrCancelled && (
          <Button variant="primary" onClick={() => void send("analyze", {})}>
            Start analysis
          </Button>
        )}
        {!running && failedOrCancelled && (
          <Button variant="primary" onClick={() => void send("analyze", { retry: true })}>
            Retry from the failed stage
          </Button>
        )}
        {running && !run?.cancelRequested && (
          <Button variant="danger" onClick={() => void send("analyze/cancel")}>
            Cancel analysis
          </Button>
        )}
      </div>
    </section>
  );
}

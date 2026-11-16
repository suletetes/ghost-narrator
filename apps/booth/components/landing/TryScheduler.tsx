"use client";

import { useMemo, useState } from "react";
import { DEFAULT_SCHEDULER_CONFIG, schedule } from "@ghost-narrator/core";
import type { Cue, SchedulerInput, SpeechSpan } from "@ghost-narrator/core";

const DURATION_MS = 20000;
const CUE_ANCHOR_MS = 8000;
const FIXED_SPEECH: SpeechSpan = { start: 15500, end: 18500 };
const MOVABLE_MAX_END_MS = 14500;

const pct = (ms: number) => `${(ms / DURATION_MS) * 100}%`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/**
 * Runs the real scheduler from @ghost-narrator/core in the browser. The visitor moves one speech
 * span and sees the description cue stay clear of it, or become a labeled pause or an unplaced cue.
 */
export function TryScheduler() {
  const [start, setStart] = useState(4000);
  const [length, setLength] = useState(3000);
  const [cueMs, setCueMs] = useState(3000);
  const [extended, setExtended] = useState(false);

  const end = Math.min(start + length, MOVABLE_MAX_END_MS);

  const result = useMemo(() => {
    const cue: Cue = {
      id: "try-cue",
      shotId: "try-shot",
      text: "Sample description",
      anchor: CUE_ANCHOR_MS,
      duration: cueMs,
      status: extended ? "extended" : "approved",
      confidence: 0.9,
    };
    const input: SchedulerInput = {
      durationMs: DURATION_MS,
      speech: [{ start, end }, FIXED_SPEECH],
      readAloud: [],
      shots: [{ id: "try-shot", start: 0, end: DURATION_MS, keyframeKeys: [] }],
      cues: [cue],
      config: DEFAULT_SCHEDULER_CONFIG,
    };
    return schedule(input);
  }, [start, end, cueMs, extended]);

  let summary: string;
  let tone: "placed" | "unplaced" | "extended" = "placed";
  let placed: { start: number; end: number } | null = null;
  let pause: { at: number; duration: number } | null = null;

  if (!result.ok) {
    summary = result.error.message;
    tone = "unplaced";
  } else {
    const s = result.value;
    const p = s.placed[0];
    const z = s.pauses[0];
    if (p) {
      placed = { start: p.start, end: p.end };
      summary = `Placed from ${seconds(p.start)} to ${seconds(p.end)}. It does not touch speech.`;
    } else if (z) {
      pause = { at: z.at, duration: z.duration };
      tone = "extended";
      summary = `The video pauses at ${seconds(z.at)} for ${seconds(z.duration)} so the description can play.`;
    } else {
      tone = "unplaced";
      const reason = s.reasons["try-cue"];
      summary =
        reason === "no-gap"
          ? "Unplaced: no gap is long enough. A person decides what to do."
          : `Unplaced (${reason ?? "unknown"}). A person decides what to do.`;
    }
  }

  return (
    <div className="gn-try">
      <div className="gn-try__controls">
        <label className="gn-try__field">
          <span className="gn-label">Speech starts at {seconds(start)}</span>
          <input
            type="range"
            min={0}
            max={13000}
            step={500}
            value={start}
            onChange={(e) => setStart(Number(e.target.value))}
          />
        </label>
        <label className="gn-try__field">
          <span className="gn-label">Speech length {seconds(end - start)}</span>
          <input
            type="range"
            min={500}
            max={8000}
            step={500}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
          />
        </label>
        <label className="gn-try__field">
          <span className="gn-label">Description length {seconds(cueMs)}</span>
          <input
            type="range"
            min={1000}
            max={8000}
            step={500}
            value={cueMs}
            onChange={(e) => setCueMs(Number(e.target.value))}
          />
        </label>
        <label className="gn-try__check">
          <input
            type="checkbox"
            checked={extended}
            onChange={(e) => setExtended(e.target.checked)}
          />
          <span>Allow an extended pause (the video stops)</span>
        </label>
      </div>

      <div className="gn-try__track" aria-hidden="true">
        <div className="gn-try__lane">
          <span
            className="gn-try__bar gn-try__bar--speech"
            style={{ left: pct(start), width: pct(end - start) }}
          />
          <span
            className="gn-try__bar gn-try__bar--speech"
            style={{
              left: pct(FIXED_SPEECH.start),
              width: pct(FIXED_SPEECH.end - FIXED_SPEECH.start),
            }}
          />
        </div>
        <div className="gn-try__lane">
          {placed ? (
            <span
              className="gn-try__bar gn-try__bar--cue"
              style={{ left: pct(placed.start), width: pct(placed.end - placed.start) }}
            />
          ) : null}
          {pause ? (
            <span
              className="gn-try__bar gn-try__bar--pause"
              style={{ left: pct(pause.at), width: "2%" }}
            />
          ) : null}
          {!placed && !pause ? (
            <span
              className="gn-try__bar gn-try__bar--unplaced"
              style={{ left: pct(CUE_ANCHOR_MS), width: pct(cueMs) }}
            />
          ) : null}
        </div>
      </div>

      <p className="gn-try__result" role="status">
        <span className={`gn-badge gn-badge--${tone}`}>
          {tone === "placed" ? "Placed" : tone === "extended" ? "Extended" : "Unplaced"}
        </span>{" "}
        {summary}
      </p>
    </div>
  );
}

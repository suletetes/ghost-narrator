"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Schedule } from "@ghost-narrator/core";
import { scheduleInputFrom } from "../../lib/schedule-input";
import { useSchedule } from "../../lib/useSchedule";
import { announce, announceAlert } from "../../src/announce";
import { isStaleFailure } from "../../src/stale";
import type { StudioData } from "../studio/studio-model";
import { Button } from "../ui/Button";
import {
  SPEECH_SPAN_LIMIT,
  draftFrom,
  draftProblem,
  scheduleSummary,
  timesKey,
} from "./speech-model";
import type { DraftSpan } from "./speech-model";

async function failureText(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    if (body.error?.code && body.error.message) return `${body.error.code}: ${body.error.message}`;
  } catch {
    // Use the status line below.
  }
  return `Request failed with status ${res.status}.`;
}

/** The reply from `PATCH /api/projects/[id]/speech`. */
interface SavedSpeech {
  speech: Array<{ id: string; start: number; end: number }>;
  schedule: Schedule;
  version: number;
}

/**
 * The speech map (REQ-SPC-005, REQ-SPC-006). A banner says that detection can miss quiet speech,
 * and each span can be corrected here. The preview runs the core scheduler in the browser, which is
 * the same function the server runs. The server result is the one saved (REQ-STU-003). A schedule
 * change is announced in the polite live region when a field is left, a span is added or removed,
 * or the map is saved (AC-STU-4).
 */
export function SpeechMap({
  projectId,
  data,
  onSaved,
  onStale,
}: {
  projectId: string;
  data: StudioData;
  onSaved: () => void;
  /** Called when the server says the map on the page is out of date, so the page reloads it. */
  onStale?: (() => void) | undefined;
}) {
  const headingId = useId();
  const errorId = useId();
  const [draft, setDraft] = useState<DraftSpan[]>(() => draftFrom(data.timeline.speech));
  const [version, setVersion] = useState(data.timeline.version);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [announceTick, setAnnounceTick] = useState(0);
  const handledTick = useRef(0);
  const announcedTimes = useRef(timesKey(draft));

  const durationMs = data.project.durationMs;
  const input = useMemo(
    () =>
      scheduleInputFrom(
        durationMs,
        { speech: draft, readAloud: data.timeline.readAloud, shots: data.timeline.shots },
        data.cues,
      ),
    [draft, durationMs, data],
  );
  const preview = useSchedule(input);
  const summary = preview ? scheduleSummary(preview) : "";

  useEffect(() => {
    if (announceTick === handledTick.current) return;
    handledTick.current = announceTick;
    announcedTimes.current = timesKey(draft);
    announce(`Schedule updated. ${summary}`);
  }, [announceTick, draft, summary]);

  /** Announces only when the spans differ from the last announced state. */
  function announceIfChanged() {
    if (timesKey(draft) !== announcedTimes.current) setAnnounceTick((t) => t + 1);
  }

  function editSpan(index: number, field: "start" | "end", raw: string) {
    const value = raw.trim() === "" ? Number.NaN : Number(raw);
    setDraft((current) =>
      current.map((span, i) => (i === index ? { ...span, [field]: value } : span)),
    );
  }

  function addSpan() {
    const last = draft[draft.length - 1];
    const start = last ? last.end : 0;
    const end = Math.min(start + 1000, durationMs);
    setDraft([...draft, { key: globalThis.crypto.randomUUID(), start, end }]);
    setAnnounceTick((t) => t + 1);
  }

  function removeSpan(index: number) {
    setDraft(draft.filter((_, i) => i !== index));
    setAnnounceTick((t) => t + 1);
  }

  async function save() {
    const problem = draftProblem(draft, durationMs);
    if (problem) {
      setError(problem);
      announceAlert(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/speech`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version,
          spans: draft.map((s) =>
            s.id === undefined
              ? { start: s.start, end: s.end }
              : { id: s.id, start: s.start, end: s.end },
          ),
        }),
      });
      if (!res.ok) {
        const message = await failureText(res);
        setError(message);
        announceAlert(message);
        if (isStaleFailure(message)) onStale?.();
        return;
      }
      const body = (await res.json()) as SavedSpeech;
      const saved = draftFrom(body.speech);
      setDraft(saved);
      setVersion(body.version);
      announcedTimes.current = timesKey(saved);
      announce(
        `Speech map saved. Schedule: ${scheduleSummary({ ok: true, value: body.schedule })}`,
      );
      onSaved();
    } catch {
      const message = "The speech map could not be saved. Check the connection and try again.";
      setError(message);
      announceAlert(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={headingId} className="gn-stack">
      <h2 id={headingId} className="gn-headline" style={{ margin: 0 }}>
        Speech map
      </h2>
      <div className="gn-panel gn-stack">
        <p>
          Speech detection can miss quiet speech. Check each span against the clip. Correct any span
          that starts or ends at the wrong time, and add any speech that detection missed.
        </p>
      </div>
      <p>Schedule preview: {summary}</p>
      {draft.length === 0 && (
        <p className="gn-hint">No speech spans yet. Add one for each stretch of speech.</p>
      )}
      <ol className="gn-stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {draft.map((span, index) => (
          <li key={span.key}>
            <fieldset className="gn-row" style={{ margin: 0 }}>
              <legend>Speech {index + 1}</legend>
              <label className="gn-field">
                <span className="gn-label">Start (ms)</span>
                <input
                  className="gn-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  aria-describedby={error ? errorId : undefined}
                  value={Number.isNaN(span.start) ? "" : span.start}
                  onChange={(e) => editSpan(index, "start", e.target.value)}
                  onBlur={announceIfChanged}
                />
              </label>
              <label className="gn-field">
                <span className="gn-label">End (ms)</span>
                <input
                  className="gn-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  aria-describedby={error ? errorId : undefined}
                  value={Number.isNaN(span.end) ? "" : span.end}
                  onChange={(e) => editSpan(index, "end", e.target.value)}
                  onBlur={announceIfChanged}
                />
              </label>
              <Button size="sm" onClick={() => removeSpan(index)}>
                Remove speech {index + 1}
              </Button>
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="gn-row">
        <Button onClick={addSpan} disabled={busy || draft.length >= SPEECH_SPAN_LIMIT}>
          Add speech span
        </Button>
        <Button variant="primary" onClick={() => void save()} disabled={busy}>
          Save speech map
        </Button>
      </div>
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

"use client";

import { useState } from "react";
import { formatTimestamp } from "@ghost-narrator/core";
import type { SpeechSpan } from "@ghost-narrator/core";
import { announce, announceAlert } from "../../src/announce";
import type { StoredBundle } from "../../src/fixture-bundle";
import {
  SAMPLE_STEP_MS,
  checkSampleTiming,
  removeSpeech,
  sampleGaps,
  shiftSpeechEnd,
  shiftSpeechStart,
} from "../../src/sample-timing";
import type { SampleGap } from "../../src/sample-timing";

interface SampleTimingProps {
  bundle: StoredBundle;
  speech: SpeechSpan[];
  onChange: (speech: SpeechSpan[]) => void;
}

const STEP_LABEL = "1 s";

/**
 * Two in-browser timing controls for the sample clip (AC-DEMO-2, AC-DEMO-3, Assumption A-18). A
 * speech span can be removed or have its end moved. A gap can be lengthened or shortened by moving
 * the start of the speech span after it. Every change runs core schedule() before it is applied.
 * Nothing is saved.
 */
export function SampleTiming({ bundle, speech, onChange }: SampleTimingProps) {
  const [error, setError] = useState("");
  const gaps = sampleGaps(bundle.durationMs, speech);

  function apply(candidate: SpeechSpan[], done: string) {
    const checked = checkSampleTiming(bundle, candidate);
    if (!checked.ok) {
      announceAlert(`Not changed. ${checked.error.message}`);
      setError(checked.error.message);
      return;
    }
    setError("");
    onChange(checked.value);
    announce(done);
  }

  return (
    <section
      aria-labelledby="sample-timing-heading"
      className="gn-panel"
      style={{ margin: "var(--gn-space-2) var(--gn-space-4) 0", padding: "var(--gn-space-3)" }}
    >
      <h2 id="sample-timing-heading" className="gn-subtitle" style={{ margin: 0 }}>
        Sample timing (not saved)
      </h2>
      <p className="gn-hint" style={{ margin: "var(--gn-space-1) 0 var(--gn-space-2)" }}>
        Labelled sample content. Each change re-runs the scheduler in this browser, and the result
        stays in this page.
      </p>
      {error ? (
        <p role="alert" style={{ color: "var(--gn-danger)", margin: "0 0 var(--gn-space-2)" }}>
          {error}
        </p>
      ) : null}

      <h3 className="gn-mono" style={{ fontSize: "var(--gn-text-xs)", margin: "0 0 4px" }}>
        Speech spans
      </h3>
      {speech.length === 0 ? (
        <p className="gn-hint">No speech spans. The whole clip is one gap.</p>
      ) : (
        <ol style={{ margin: 0, paddingLeft: "var(--gn-space-4)" }}>
          {speech.map((span, i) => (
            <li key={`speech-${i}`} style={{ marginBottom: "4px" }}>
              <span className="gn-mono" style={{ fontSize: "12px" }}>
                Speech {i + 1}: {formatTimestamp(span.start)} to {formatTimestamp(span.end)}
              </span>{" "}
              <button
                type="button"
                className="gn-button gn-button--sm"
                aria-label={`Speech ${i + 1}: end ${STEP_LABEL} earlier`}
                onClick={() =>
                  apply(
                    shiftSpeechEnd(speech, i, -SAMPLE_STEP_MS),
                    `Speech ${i + 1} ends ${STEP_LABEL} earlier. Placements re-run in this page.`,
                  )
                }
              >
                End -1 s
              </button>{" "}
              <button
                type="button"
                className="gn-button gn-button--sm"
                aria-label={`Speech ${i + 1}: end ${STEP_LABEL} later`}
                onClick={() =>
                  apply(
                    shiftSpeechEnd(speech, i, SAMPLE_STEP_MS),
                    `Speech ${i + 1} ends ${STEP_LABEL} later. Placements re-run in this page.`,
                  )
                }
              >
                End +1 s
              </button>{" "}
              <button
                type="button"
                className="gn-button gn-button--sm"
                aria-label={`Speech ${i + 1}: remove`}
                onClick={() =>
                  apply(
                    removeSpeech(speech, i),
                    `Speech ${i + 1} removed. Placements re-run in this page.`,
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
      )}

      <h3
        className="gn-mono"
        style={{ fontSize: "var(--gn-text-xs)", margin: "var(--gn-space-3) 0 4px" }}
      >
        Gaps
      </h3>
      {gaps.ok ? (
        <ol style={{ margin: 0, paddingLeft: "var(--gn-space-4)" }}>
          {gaps.value.map((gap, i) => (
            <GapRow
              key={`gap-${i}`}
              index={i}
              gap={gap}
              onLengthen={() => {
                if (gap.nextSpan === null) return;
                apply(
                  shiftSpeechStart(speech, gap.nextSpan, SAMPLE_STEP_MS),
                  `Gap ${i + 1} lengthened by ${STEP_LABEL}. Placements re-run in this page.`,
                );
              }}
              onShorten={() => {
                if (gap.nextSpan === null) return;
                apply(
                  shiftSpeechStart(speech, gap.nextSpan, -SAMPLE_STEP_MS),
                  `Gap ${i + 1} shortened by ${STEP_LABEL}. Placements re-run in this page.`,
                );
              }}
            />
          ))}
        </ol>
      ) : (
        <p role="alert">{gaps.error.message}</p>
      )}
    </section>
  );
}

function GapRow({
  index,
  gap,
  onLengthen,
  onShorten,
}: {
  index: number;
  gap: SampleGap;
  onLengthen: () => void;
  onShorten: () => void;
}) {
  const label = `Gap ${index + 1}`;
  const locked = gap.nextSpan === null;
  return (
    <li style={{ marginBottom: "4px" }}>
      <span className="gn-mono" style={{ fontSize: "12px" }}>
        {label}: {formatTimestamp(gap.start)} to {formatTimestamp(gap.end)}
      </span>{" "}
      <button
        type="button"
        className="gn-button gn-button--sm"
        aria-label={`${label}: lengthen by ${STEP_LABEL}`}
        disabled={locked}
        onClick={onLengthen}
      >
        Lengthen
      </button>{" "}
      <button
        type="button"
        className="gn-button gn-button--sm"
        aria-label={`${label}: shorten by ${STEP_LABEL}`}
        disabled={locked}
        onClick={onShorten}
      >
        Shorten
      </button>
      {locked ? <span className="gn-hint"> The end of the clip is not editable.</span> : null}
    </li>
  );
}

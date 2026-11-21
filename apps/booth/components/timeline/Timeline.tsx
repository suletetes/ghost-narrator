"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { announce } from "../../src/announce";
import {
  LANE_LABELS,
  LANE_ORDER,
  LANE_PATTERN,
  formatFrame,
  formatMs,
  frameAt,
  framesPerSecond,
  movePlayhead,
  msOfFrame,
  nextShotStart,
  orderBlocks,
  percentOf,
  stepIndex,
} from "./model";
import type { FrameRate, Lane, TimelineBlock } from "./model";
import { TimelineList } from "./TimelineList";

export interface TimelineProps {
  durationMs: number;
  rate: FrameRate;
  blocks: TimelineBlock[];
  /** Start times of every shot, for `[` and `]`. */
  shotStarts: number[];
  /** Enter on a block selects the cue it stands for (ui.md section 16). */
  onSelect?: (block: TimelineBlock) => void;
  /** Block id drawn with the selection outline, for example `cue-c1`. */
  selectedBlockId?: string | undefined;
}

const PATTERN_STYLE: Record<string, string> = {
  solid: "none",
  hatched: "repeating-linear-gradient(45deg, transparent 0 4px, currentColor 4px 5px)",
  dotted: "radial-gradient(currentColor 1px, transparent 1px) 0 0 / 6px 6px",
  striped: "repeating-linear-gradient(90deg, transparent 0 6px, currentColor 6px 8px)",
};

/**
 * Speech, read-aloud blocks, cues and pauses on one time axis (REQ-STU-002). Each block is a button
 * with a text label and a pattern. The visually hidden TimelineList gives the same data as text
 * (REQ-A11Y-005). Arrow keys move between blocks in time order. Left and Right move the playhead
 * by one frame, and Shift with them by one second (ui.md section 16). `[` and `]` jump to shots.
 */
export function Timeline({
  durationMs,
  rate,
  blocks,
  shotStarts,
  onSelect,
  selectedBlockId,
}: TimelineProps) {
  const ordered = orderBlocks(blocks);
  const [playhead, setPlayhead] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);
  const [showList, setShowList] = useState(false);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  function movePlayheadBy(frames: number) {
    const frame = movePlayhead(frameAt(playhead, rate), frames, rate, durationMs);
    const ms = msOfFrame(frame, rate);
    setPlayhead(ms);
    announce(formatFrame(frame, rate));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable='true']")) return;
    const key = event.key;
    const shift = event.shiftKey;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      const current = buttons.current.findIndex((b) => b === document.activeElement);
      const from = current < 0 ? focusIndex : current;
      const next = stepIndex(ordered.length, from, key === "ArrowDown" ? 1 : -1);
      setFocusIndex(next);
      buttons.current[next]?.focus();
      return;
    }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      const frames = shift ? framesPerSecond(rate) : 1;
      movePlayheadBy(key === "ArrowLeft" ? -frames : frames);
      return;
    }
    if (key === "[" || key === "]") {
      const next = nextShotStart(shotStarts, playhead, key === "]" ? 1 : -1);
      if (next !== null) {
        setPlayhead(next);
        announce(`Shot at ${formatMs(next)}`);
      }
      return;
    }
    if (key === "Enter") {
      const current = buttons.current.findIndex((b) => b === document.activeElement);
      const block = ordered[current];
      if (!block) return;
      // A button also fires a click on Enter. Cancel that default so selection happens once, here.
      event.preventDefault();
      onSelect?.(block);
      return;
    }
  }

  const ticks = rulerTicks(durationMs);

  return (
    <div className="gn-tl" onKeyDown={onKeyDown}>
      <div className="gn-tl-head">
        <span className="gn-st-eyebrow">Timeline</span>
        <ul className="gn-tl-legend" aria-label="Lane key">
          {LANE_ORDER.map((lane) => (
            <li key={lane}>
              <span
                className={`gn-tl-swatch gn-tl-block--${lane}`}
                data-pattern={LANE_PATTERN[lane]}
                style={{ backgroundImage: PATTERN_STYLE[LANE_PATTERN[lane]] ?? "none" }}
                aria-hidden="true"
              />
              {LANE_LABELS[lane]}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="gn-button gn-button--ghost gn-button--sm"
          aria-expanded={showList}
          onClick={() => setShowList((v) => !v)}
        >
          {showList ? "Hide list" : "Show as list"}
        </button>
      </div>
      <div className="gn-tl-body" role="group" aria-label="Timeline">
        <div className="gn-tl-ruler gn-mono" aria-hidden="true">
          {ticks.map((ms) => (
            <span key={ms} style={{ left: `${percentOf(ms, durationMs)}%` }}>
              {formatMs(ms).slice(0, -4)}
            </span>
          ))}
        </div>
        {LANE_ORDER.map((lane: Lane) => {
          const laneBlocks = ordered.filter((b) => b.lane === lane);
          return (
            <div key={lane} role="group" aria-label={LANE_LABELS[lane]} className="gn-tl-lane">
              <span className="gn-tl-label gn-mono" aria-hidden="true">
                {LANE_LABELS[lane]}
              </span>
              <div className="gn-tl-track">
                {laneBlocks.map((block) => {
                  const index = ordered.indexOf(block);
                  return (
                    <button
                      key={block.id}
                      ref={(el) => {
                        buttons.current[index] = el;
                      }}
                      type="button"
                      className={`gn-tl-block gn-tl-block--${lane}`}
                      data-selected={block.id === selectedBlockId ? "true" : undefined}
                      tabIndex={index === focusIndex ? 0 : -1}
                      onFocus={() => setFocusIndex(index)}
                      onClick={() => onSelect?.(block)}
                      aria-label={`${block.label}, ${formatMs(block.start)} to ${formatMs(block.end)}`}
                      data-pattern={LANE_PATTERN[lane]}
                      style={{
                        left: `${percentOf(block.start, durationMs)}%`,
                        width: `${Math.max(1, percentOf(block.end - block.start, durationMs))}%`,
                        backgroundImage: PATTERN_STYLE[LANE_PATTERN[lane]] ?? "none",
                      }}
                    >
                      {percentOf(block.end - block.start, durationMs) >= 8 && (
                        <span aria-hidden="true">{shortLabel(block)}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div className="gn-tl-playhead-area" aria-hidden="true">
          <div
            data-testid="playhead"
            className="gn-tl-playhead"
            style={{ left: `${percentOf(playhead, durationMs)}%` }}
          />
        </div>
      </div>
      <p className="gn-tl-readout gn-mono" aria-live="off" data-testid="playhead-readout">
        {formatFrame(frameAt(playhead, rate), rate)} at {formatMs(playhead)}
        <span className="gn-st-muted"> Left and Right move one frame. [ and ] jump to shots.</span>
      </p>
      <TimelineList blocks={ordered} visible={showList} />
    </div>
  );
}

/** The text drawn on a wide block. The full label stays in aria-label and the text list. */
function shortLabel(block: TimelineBlock): string {
  if (block.lane === "cues") return block.label.split(",")[0] ?? block.label;
  if (block.lane === "pauses") return "Pause";
  if (block.lane === "read-aloud") return "Title card";
  return block.label;
}

/** Up to nine evenly spaced ruler labels, on whole seconds. */
function rulerTicks(durationMs: number): number[] {
  if (durationMs <= 0) return [0];
  const step = Math.max(1000, Math.ceil(durationMs / 8 / 1000) * 1000);
  const out: number[] = [];
  for (let ms = 0; ms < durationMs; ms += step) out.push(ms);
  return out;
}

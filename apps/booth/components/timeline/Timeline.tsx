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
export function Timeline({ durationMs, rate, blocks, shotStarts, onSelect }: TimelineProps) {
  const ordered = orderBlocks(blocks);
  const [playhead, setPlayhead] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);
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
      if (block && onSelect) onSelect(block);
    }
  }

  return (
    <div className="gn-stack" onKeyDown={onKeyDown}>
      <div
        className="gn-timeline"
        role="group"
        aria-label="Timeline"
        style={{ position: "relative", minHeight: "8rem" }}
      >
        {LANE_ORDER.map((lane: Lane) => {
          const laneBlocks = ordered.filter((b) => b.lane === lane);
          return (
            <div
              key={lane}
              role="group"
              aria-label={LANE_LABELS[lane]}
              className="gn-timeline-lane"
            >
              <span className="gn-mono">{LANE_LABELS[lane]}</span>
              <div style={{ position: "relative", height: "1.75rem" }}>
                {laneBlocks.map((block) => {
                  const index = ordered.indexOf(block);
                  return (
                    <button
                      key={block.id}
                      ref={(el) => {
                        buttons.current[index] = el;
                      }}
                      type="button"
                      tabIndex={index === focusIndex ? 0 : -1}
                      onFocus={() => setFocusIndex(index)}
                      onClick={() => onSelect?.(block)}
                      aria-label={`${block.label}, ${formatMs(block.start)} to ${formatMs(block.end)}`}
                      data-pattern={LANE_PATTERN[lane]}
                      style={{
                        position: "absolute",
                        left: `${percentOf(block.start, durationMs)}%`,
                        width: `${Math.max(1, percentOf(block.end - block.start, durationMs))}%`,
                        top: 0,
                        bottom: 0,
                        minWidth: "24px",
                        minHeight: "24px",
                        backgroundImage: PATTERN_STYLE[LANE_PATTERN[lane]] ?? "none",
                        overflow: "hidden",
                        textAlign: "left",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {block.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div
          aria-hidden="true"
          data-testid="playhead"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${percentOf(playhead, durationMs)}%`,
            width: "2px",
            background: "var(--gn-playhead)",
          }}
        />
      </div>
      <p className="gn-mono" aria-live="off" data-testid="playhead-readout">
        {formatFrame(frameAt(playhead, rate), rate)} at {formatMs(playhead)}
      </p>
      <TimelineList blocks={ordered} />
    </div>
  );
}

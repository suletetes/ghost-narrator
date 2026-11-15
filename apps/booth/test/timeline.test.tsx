// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({ announce: announceMock, notify: vi.fn() }));

import {
  formatFrame,
  formatMs,
  frameAt,
  isApproximateRate,
  msOfFrame,
  nextShotStart,
  orderBlocks,
  stepIndex,
} from "../components/timeline/model";
import type { TimelineBlock } from "../components/timeline/model";
import { Timeline } from "../components/timeline/Timeline";

afterEach(() => {
  cleanup();
  announceMock.mockReset();
});

const RATE = { numerator: 30, denominator: 1 };

const BLOCKS: TimelineBlock[] = [
  { id: "sp1", lane: "speech", start: 0, end: 2000, label: "Speech 1" },
  { id: "rd1", lane: "read-aloud", start: 500, end: 1500, label: "Title card 1" },
  { id: "cue1", lane: "cues", start: 2500, end: 3300, label: "Cue 1, approved" },
  { id: "cue2", lane: "cues", start: 4000, end: 4800, label: "Cue 2, draft" },
  { id: "pz1", lane: "pauses", start: 3300, end: 4000, label: "Pause for cue 1" },
];

describe("frame numbers (REQ-STU-021)", () => {
  it("computes floor(ms x numerator / (denominator x 1000))", () => {
    expect(frameAt(1000, RATE)).toBe(30);
    expect(frameAt(999, RATE)).toBe(29);
    expect(frameAt(1001, { numerator: 30000, denominator: 1001 })).toBe(30);
    expect(frameAt(2002, { numerator: 30000, denominator: 1001 })).toBe(60);
  });

  it("returns the first millisecond of a frame that maps back to that frame", () => {
    for (const frame of [0, 1, 29, 30, 997]) {
      expect(frameAt(msOfFrame(frame, RATE), RATE)).toBe(frame);
      const drop = { numerator: 30000, denominator: 1001 };
      expect(frameAt(msOfFrame(frame, drop), drop)).toBe(frame);
    }
  });

  it("labels drop-frame rates as approximate (SA-039)", () => {
    expect(isApproximateRate({ numerator: 30000, denominator: 1001 })).toBe(true);
    expect(isApproximateRate(RATE)).toBe(false);
    expect(formatFrame(12, { numerator: 60000, denominator: 1001 })).toBe(
      "Frame 12 (approximate, drop-frame rate)",
    );
    expect(formatFrame(12, RATE)).toBe("Frame 12");
  });
});

describe("timeline model", () => {
  it("orders blocks by start, then lane, then id", () => {
    expect(orderBlocks(BLOCKS).map((b) => b.id)).toEqual(["sp1", "rd1", "cue1", "pz1", "cue2"]);
  });

  it("moves an index inside the list and stops at both ends", () => {
    expect(stepIndex(3, 0, -1)).toBe(0);
    expect(stepIndex(3, 2, 1)).toBe(2);
    expect(stepIndex(3, 1, 1)).toBe(2);
    expect(stepIndex(0, 0, 1)).toBe(-1);
  });

  it("finds the previous and next shot start around the playhead", () => {
    expect(nextShotStart([0, 5000, 9000], 1000, 1)).toBe(5000);
    expect(nextShotStart([0, 5000, 9000], 1000, -1)).toBe(0);
    expect(nextShotStart([0, 5000], 5000, 1)).toBeNull();
    expect(nextShotStart([0, 5000], 0, -1)).toBeNull();
  });

  it("formats times as m:ss.mmm", () => {
    expect(formatMs(65_042)).toBe("1:05.042");
    expect(formatMs(-5)).toBe("0:00.000");
  });
});

describe("Timeline component", () => {
  function renderTimeline(onSelect = vi.fn()) {
    render(
      <Timeline
        durationMs={6000}
        rate={RATE}
        blocks={BLOCKS}
        shotStarts={[0, 3000]}
        onSelect={onSelect}
      />,
    );
    return onSelect;
  }

  it("AC-STU-1: names every lane and gives each block a text label", () => {
    renderTimeline();
    for (const lane of ["Speech", "Read-aloud blocks", "Cues", "Pauses"]) {
      expect(screen.getByRole("group", { name: lane })).toBeTruthy();
    }
    expect(
      screen.getByRole("button", { name: /Cue 1, approved, 0:02.500 to 0:03.300/ }),
    ).toBeTruthy();
  });

  it("AC-STU-1: gives the same blocks as an ordered text list", () => {
    renderTimeline();
    const list = screen.getByRole("list", { name: "Timeline as text" });
    expect(list.children).toHaveLength(BLOCKS.length);
    expect(list.textContent).toContain("Cues: Cue 2, draft, from 0:04.000 to 0:04.800");
  });

  it("moves focus between blocks with Up and Down in time order", () => {
    renderTimeline();
    const first = screen.getByRole("button", { name: /Speech 1/ });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^Title card 1/);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^Cue 1, approved/);
  });

  it("selects the focused block with Enter", () => {
    const onSelect = renderTimeline();
    const cue = screen.getByRole("button", { name: /Cue 2, draft/ });
    cue.focus();
    fireEvent.keyDown(cue, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "cue2" }));
  });

  it("moves the playhead one frame with Right and one second with Shift+Right", () => {
    renderTimeline();
    const readout = () => screen.getByTestId("playhead-readout").textContent ?? "";
    expect(readout()).toContain("Frame 0");
    fireEvent.keyDown(screen.getByRole("button", { name: /Speech 1/ }), { key: "ArrowRight" });
    expect(readout()).toContain("Frame 1");
    expect(announceMock).toHaveBeenLastCalledWith("Frame 1");
    fireEvent.keyDown(screen.getByRole("button", { name: /Speech 1/ }), {
      key: "ArrowRight",
      shiftKey: true,
    });
    expect(readout()).toContain("Frame 31");
  });

  it("does not move the playhead before frame 0", () => {
    renderTimeline();
    fireEvent.keyDown(screen.getByRole("button", { name: /Speech 1/ }), { key: "ArrowLeft" });
    expect(screen.getByTestId("playhead-readout").textContent).toContain("Frame 0");
  });

  it("jumps to the next shot with ]", () => {
    renderTimeline();
    fireEvent.keyDown(screen.getByRole("button", { name: /Speech 1/ }), { key: "]" });
    expect(announceMock).toHaveBeenLastCalledWith("Shot at 0:03.000");
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatTimestamp } from "@ghost-narrator/core";
import { RECORDED_DEMO_BUNDLE_AVAILABLE } from "../lib/demo-bundle";
import { FIXTURE_BUNDLE } from "../src/fixture-bundle";

vi.mock("../src/announce", () => ({ announce: vi.fn(), announceAlert: vi.fn(), notify: vi.fn() }));

import DemoPage from "../app/demo/page";

afterEach(() => cleanup());

describe("demo mode (REQ-DEM-002, REQ-DEM-007)", () => {
  it("says there is no recorded bundle yet while the T-026 step is not done", () => {
    expect(RECORDED_DEMO_BUNDLE_AVAILABLE).toBe(false);
    render(<DemoPage />);
    expect(screen.getByText(/No recorded demo bundle yet/)).toBeTruthy();
    expect(screen.getByText("Sample")).toBeTruthy();
  });

  it("offers the reset and the way to make a project, both with a valid target", () => {
    render(<DemoPage />);
    expect(screen.getByRole("button", { name: "Reset the demo" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Make your own project" }).getAttribute("href")).toBe(
      "/app",
    );
  });

  it("needs no sign-in and makes no network call (AC-DEMO-1)", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    try {
      render(<DemoPage />);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(screen.queryByText(/sign in/i)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("uses no browser storage", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem");
    render(<DemoPage />);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

const CUE_TEXT = {
  c1: "A ship rocks at anchor under a pale sky.",
  c2: "A man in a long coat climbs the quay steps.",
  c3: "He stops at a door and reads a folded letter.",
  c4: "The door opens onto an empty hall.",
} as const;

/** Approves the four sample cues that have a valid measurement. c5 stays Draft. */
function approveSampleCues() {
  for (const text of Object.values(CUE_TEXT)) {
    // The cue row is the first match in the DOM (the cue list comes before the inspector).
    fireEvent.click(screen.getAllByText(text)[0] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: /^Approve cue/ }));
  }
}

function placedCount(): number {
  return screen.queryAllByText("Placed", { exact: true }).length;
}

function unplacedCount(): number {
  return screen.queryAllByText("Unplaced", { exact: true }).length;
}

function speechSpanCount(): number {
  return screen.queryAllByRole("button", { name: /^Speech \d: remove$/ }).length;
}

describe("sample timing controls (AC-DEMO-2, AC-DEMO-3, Assumption A-18)", () => {
  let clock = 0;

  beforeEach(() => {
    // Decisions are throttled to one per 400 ms. Each call moves the clock by one second.
    clock = 0;
    vi.spyOn(Date, "now").mockImplementation(() => (clock += 1000));
    window.matchMedia = vi.fn(() => ({ matches: false })) as unknown as typeof window.matchMedia;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("AC-DEMO-3: removes one speech span, re-runs placement in the browser, and saves nothing", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    try {
      render(<DemoPage />);
      expect(speechSpanCount()).toBe(3);
      approveSampleCues();
      expect(placedCount()).toBe(3);
      expect(unplacedCount()).toBe(1);

      fireEvent.click(screen.getByRole("button", { name: "Speech 2: remove" }));

      expect(speechSpanCount()).toBe(2);
      expect(
        screen.queryByText(`Speech 2: ${formatTimestamp(22000)} to ${formatTimestamp(30000)}`),
      ).toBeNull();
      expect(placedCount()).toBe(4);
      expect(unplacedCount()).toBe(0);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(setItem).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("AC-DEMO-3: shortens a speech span end by 1 s and refuses an empty span with the core message", () => {
    render(<DemoPage />);
    const earlier = screen.getByRole("button", { name: "Speech 2: end 1 s earlier" });
    // The span runs 22 s to 30 s. Eight steps of 1 s would make it empty, so the eighth is refused.
    for (let i = 0; i < 7; i++) fireEvent.click(earlier);
    expect(
      screen.getByText(`Speech 2: ${formatTimestamp(22000)} to ${formatTimestamp(23000)}`),
    ).toBeTruthy();

    fireEvent.click(earlier);

    expect(screen.getByRole("alert").textContent).toBe(
      "Speech span 1 is not a valid interval inside the clip.",
    );
    expect(
      screen.getByText(`Speech 2: ${formatTimestamp(22000)} to ${formatTimestamp(23000)}`),
    ).toBeTruthy();
  });

  it("AC-DEMO-2: lengthens a gap, which moves the next speech span and re-runs placement", () => {
    render(<DemoPage />);
    approveSampleCues();
    expect(placedCount()).toBe(3);
    expect(unplacedCount()).toBe(1);

    // Gap 2 runs from 9 s to 22 s. Five steps of 1 s move the next span start to 27 s, which
    // gives the approved cue c3 (anchored at 24 s) room, so the scheduler places it.
    const lengthen = screen.getByRole("button", { name: "Gap 2: lengthen by 1 s" });
    for (let i = 0; i < 5; i++) fireEvent.click(lengthen);

    expect(
      screen.getByText(`Speech 2: ${formatTimestamp(27000)} to ${formatTimestamp(30000)}`),
    ).toBeTruthy();
    expect(placedCount()).toBe(4);
    expect(unplacedCount()).toBe(0);
  });

  it("AC-DEMO-2: the clip-end gap has no edit control", () => {
    render(<DemoPage />);
    const lengthen = screen.getByRole("button", { name: "Gap 4: lengthen by 1 s" });
    expect((lengthen as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("The end of the clip is not editable.")).toBeTruthy();
  });

  it("the reset restores the sample speech spans", () => {
    render(<DemoPage />);
    fireEvent.click(screen.getByRole("button", { name: "Speech 2: remove" }));
    expect(speechSpanCount()).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Reset the demo" }));
    expect(speechSpanCount()).toBe(3);
  });
});

describe("demo video header", () => {
  it("shows the sample title and no frame rate", () => {
    render(<DemoPage />);
    expect(screen.getAllByText(FIXTURE_BUNDLE.title).length).toBeGreaterThan(0);
    expect(screen.queryByText(/fps/)).toBeNull();
  });
});

describe("demo reject note counter", () => {
  it("counts the note down from the 200 character field limit", () => {
    render(<DemoPage />);
    fireEvent.click(screen.getByRole("button", { name: /^Reject/ }));
    expect(screen.getByText("Note (optional, 200 characters left)")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Note \(optional/), {
      target: { value: "0123456789" },
    });
    expect(screen.getByText("Note (optional, 190 characters left)")).toBeTruthy();
  });
});

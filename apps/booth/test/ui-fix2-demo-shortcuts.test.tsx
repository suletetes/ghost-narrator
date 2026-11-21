// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatTimestamp } from "@ghost-narrator/core";
import { FIXTURE_BUNDLE } from "../src/fixture-bundle";
import { Studio } from "../components/demo/PrototypeStudio";
import DemoPage from "../app/demo/page";

vi.mock("../src/announce", () => ({ announce: vi.fn(), announceAlert: vi.fn(), notify: vi.fn() }));

beforeEach(() => {
  window.matchMedia = vi.fn(() => ({ matches: false })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("F01: global demo shortcuts leave focused controls alone", () => {
  it("does not prevent Space or K on a button, but still works on the page", () => {
    render(<Studio bundle={FIXTURE_BUNDLE} />);
    const keys = screen.getByRole("button", { name: "Keys (?)" });
    keys.focus();

    // fireEvent returns false when preventDefault was called.
    expect(fireEvent.keyDown(keys, { key: " " })).toBe(true);
    expect(fireEvent.keyDown(keys, { key: "k" })).toBe(true);
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();

    fireEvent.keyDown(screen.getByRole("note"), { key: " " });
    expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
  });

  it("does not start an edit from E while a button is focused", () => {
    render(<Studio bundle={FIXTURE_BUNDLE} />);
    const keys = screen.getByRole("button", { name: "Keys (?)" });
    keys.focus();
    fireEvent.keyDown(keys, { key: "e" });
    expect(screen.queryByRole("textbox", { name: "Cue text" })).toBeNull();

    fireEvent.keyDown(screen.getByRole("note"), { key: "e" });
    expect(screen.getByRole("textbox", { name: "Cue text" })).toBeTruthy();
  });
});

describe("F02: the demo transport drives the simulated clock", () => {
  it("advances while playing, stops on pause, and clamps to the clip length", () => {
    vi.useFakeTimers();
    render(<Studio bundle={FIXTURE_BUNDLE} />);
    expect(screen.getByText(formatTimestamp(36_000))).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText(formatTimestamp(39_000))).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText(formatTimestamp(39_000))).toBeTruthy();
    expect(screen.queryByText(formatTimestamp(44_000))).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    // One match is the total duration; the second is the clamped playhead.
    expect(screen.getAllByText(formatTimestamp(FIXTURE_BUNDLE.durationMs)).length).toBe(2);
  });
});

describe("F03/F04/F10: demo decisions and keys", () => {
  it("records two rapid approvals instead of dropping the second", () => {
    vi.spyOn(Date, "now").mockReturnValue(1000);
    render(<Studio bundle={FIXTURE_BUNDLE} />);

    for (const index of [0, 1]) {
      fireEvent.click(screen.getAllByRole("option")[index] as HTMLElement);
      fireEvent.click(screen.getByRole("button", { name: /^Approve cue/ }));
    }

    const rows = screen.getAllByRole("option");
    expect(within(rows[0] as HTMLElement).getByText("Approved")).toBeTruthy();
    expect(within(rows[1] as HTMLElement).getByText("Approved")).toBeTruthy();
  });

  it("moves the selection only inside the active filter", () => {
    vi.spyOn(Date, "now").mockReturnValue(1000);
    render(<Studio bundle={FIXTURE_BUNDLE} />);

    for (const index of [0, 1]) {
      fireEvent.click(screen.getAllByRole("option")[index] as HTMLElement);
      fireEvent.click(screen.getByRole("button", { name: /^Approve cue/ }));
    }
    fireEvent.click(screen.getByRole("button", { name: "approved" }));

    const rows = screen.getAllByRole("option");
    expect(rows).toHaveLength(2);
    expect(rows[1]?.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(screen.getByRole("note"), { key: "ArrowDown" });
    const after = screen.getAllByRole("option");
    expect(after).toHaveLength(2);
    expect(after[1]?.getAttribute("aria-selected")).toBe("true");
  });

  it("keys editable speech blocks by value, so removing one does not reuse its node", () => {
    render(<DemoPage />);
    const before = document.querySelectorAll<HTMLElement>(".gn-timeline-block--speech");
    expect(before).toHaveLength(3);
    const middle = before[1];

    fireEvent.click(screen.getByRole("button", { name: "Speech 2: remove" }));

    const after = document.querySelectorAll<HTMLElement>(".gn-timeline-block--speech");
    expect(after).toHaveLength(2);
    expect(after[1]).not.toBe(middle);
  });
});

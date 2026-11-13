// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RECORDED_DEMO_BUNDLE_AVAILABLE } from "../lib/demo-bundle";

vi.mock("../src/announce", () => ({ announce: vi.fn(), notify: vi.fn() }));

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

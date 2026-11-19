// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudioView } from "../components/studio/StudioView";

vi.mock("../src/announce", () => ({
  announce: vi.fn(),
  announceAlert: vi.fn(),
  notify: vi.fn(),
}));

const studioBody = {
  project: { title: "Harbour", state: "draft", durationMs: 10_000 },
  cues: [
    { id: "c1", shotId: "s1", text: "A door opens.", status: "draft", duration: 1000, version: 1 },
  ],
  timeline: { version: 1, speech: [], readAloud: [], shots: [] },
  schedule: null,
  videoUrl: null,
  voices: [],
};

function mockFetch(sessionClass: string): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/session") return Response.json({ session: { class: sessionClass } });
      if (url === "/api/projects/p1") return Response.json(studioBody);
      return new Promise<Response>(() => {});
    }),
  );
}

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("F04: studio panes follow the ARIA tabs pattern", () => {
  it("links each tab to its panel and keeps a single tab in the tab order", async () => {
    mockFetch("describer");
    render(<StudioView projectId="p1" />);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Cues", "Player", "Inspector"]);
    expect(tabs[0]?.getAttribute("aria-controls")).toBeTruthy();
    expect(tabs[0]?.tabIndex).toBe(0);
    expect(tabs[1]?.tabIndex).toBe(-1);
    const panel = document.getElementById(tabs[0]?.getAttribute("aria-controls") ?? "");
    expect(panel?.getAttribute("role")).toBe("tabpanel");
    expect(panel?.getAttribute("aria-labelledby")).toBe(tabs[0]?.id);
  });

  it("moves selection and focus with the arrow keys", async () => {
    mockFetch("describer");
    render(<StudioView projectId="p1" />);
    const tabs = await screen.findAllByRole("tab");
    tabs[0]?.focus();
    fireEvent.keyDown(tabs[0] as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1]?.getAttribute("aria-selected")).toBe("true");
    expect(tabs[1]?.tabIndex).toBe(0);
    expect(tabs[0]?.tabIndex).toBe(-1);
  });

  it("moves focus into the inspector when the focused cue row is in a pane that hides", async () => {
    mockFetch("describer");
    render(<StudioView projectId="p1" />);
    await screen.findAllByRole("tab");
    const cue = screen.getByRole("button", { name: /Cue 1, Draft/ });
    cue.focus();
    expect(document.activeElement).toBe(cue);
    fireEvent.click(cue);
    const panels = screen.getAllByRole("tabpanel");
    await waitFor(() => expect(document.activeElement).toBe(panels[2]));
  });
});

describe("F07: the studio gates privileged controls for a visitor", () => {
  it("hides Settings and shows an invite notice", async () => {
    mockFetch("visitor");
    render(<StudioView projectId="p1" />);
    await screen.findAllByRole("tab");
    expect(screen.queryByRole("button", { name: /^Settings$/ })).toBeNull();
    expect(screen.getByText(/Invite required to change cues or settings/)).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Get an invite code" }).length).toBeGreaterThan(0);
  });
});

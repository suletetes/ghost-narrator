// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExportPanel } from "../components/export/ExportPanel";
import { StudioView } from "../components/studio/StudioView";
import { DOWNLOAD_SECONDS } from "../lib/limits";
import { announce } from "../src/announce";

vi.mock("../src/announce", () => ({
  announce: vi.fn(),
  announceAlert: vi.fn(),
  notify: vi.fn(),
}));

const studioBody = {
  project: { title: "Harbour", state: "analyzed", durationMs: 10_000 },
  cues: [
    {
      id: "c1",
      shotId: "s1",
      text: "A door opens.",
      status: "approved",
      duration: 1000,
      version: 1,
    },
  ],
  timeline: { version: 1, speech: [], readAloud: [], shots: [] },
  schedule: { placed: [{ cueId: "c1", start: 1000, end: 2000 }], pauses: [], unplaced: [] },
  videoUrl: "https://video.example.test/source.mp4",
  voices: [],
};

const exportView = {
  cues: [{ id: "c1", text: "A door opens.", status: "approved", duration: 1000 }],
  schedule: { placed: [{ cueId: "c1", start: 1000, end: 2000 }], pauses: [], unplaced: [] },
  videoUrl: "https://video.example.test/source.mp4",
};

function mockFetch(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/session") return Response.json({ session: { class: "describer" } });
      if (url === "/api/projects/p1") return Response.json(studioBody);
      if (url.includes("/audio"))
        return Response.json({ url: "https://audio.example.test/c1.mp3" });
      return new Response(null, { status: 404 });
    }),
  );
}

/** Flush the fetch promise chains without relying on waitFor, which needs real timers. */
async function settle(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  mockFetch();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("F06: listen links expire after their lifetime", () => {
  it("resets the studio player to idle and announces the expiry", async () => {
    render(<StudioView projectId="p1" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Listen to the described track" }));
    await settle();
    expect(screen.queryByRole("group", { name: "Listen mode controls" })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(DOWNLOAD_SECONDS * 1000);
    });
    await settle();

    expect(screen.queryByRole("group", { name: "Listen mode controls" })).toBeNull();
    expect(screen.getByRole("button", { name: "Listen" })).toBeTruthy();
    expect(announce).toHaveBeenCalledWith(expect.stringMatching(/expired/i));
  });

  it("resets the export player to idle and announces the expiry", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/projects/p1") return Response.json(exportView);
        if (url.includes("/audio"))
          return Response.json({ url: "https://audio.example.test/c1.mp3" });
        return new Response(null, { status: 404 });
      }),
    );
    render(<ExportPanel projectId="p1" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Listen to the described track" }));
    await settle();
    expect(screen.queryByRole("group", { name: "Listen mode controls" })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(DOWNLOAD_SECONDS * 1000);
    });
    await settle();

    expect(screen.queryByRole("group", { name: "Listen mode controls" })).toBeNull();
    expect(screen.getByRole("button", { name: "Listen to the described track" })).toBeTruthy();
    expect(announce).toHaveBeenCalledWith(expect.stringMatching(/expired/i));
  });

  it("cancels the expiry timer when the studio listen state is reset", async () => {
    render(<StudioView projectId="p1" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Listen to the described track" }));
    await settle();
    expect(screen.queryByRole("group", { name: "Listen mode controls" })).toBeTruthy();

    // Leaving listen mode clears the timer, so advancing well past the lifetime stays inert.
    fireEvent.click(screen.getByRole("button", { name: "Back to review" }));
    await settle();
    act(() => {
      vi.advanceTimersByTime(DOWNLOAD_SECONDS * 2000);
    });
    await settle();
    expect(announce).not.toHaveBeenCalledWith(expect.stringMatching(/expired/i));
  });

  it("does not announce an expiry after unmount", async () => {
    const view = render(<ExportPanel projectId="p1" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Listen to the described track" }));
    await settle();
    view.unmount();
    act(() => {
      vi.advanceTimersByTime(DOWNLOAD_SECONDS * 1000);
    });
    expect(announce).not.toHaveBeenCalledWith(expect.stringMatching(/expired/i));
  });
});

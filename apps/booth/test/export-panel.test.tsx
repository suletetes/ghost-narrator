// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { Schedule } from "@ghost-narrator/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportPanel } from "../components/export/ExportPanel";
import { blockedCues } from "../components/export/export-logic";
import type { ExportView } from "../components/export/export-logic";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const schedule: Schedule = {
  placed: [{ cueId: "c1", start: 1000, end: 2000 }],
  pauses: [{ cueId: "c2", at: 6000, duration: 2500 }],
  unplaced: ["c3"],
  reasons: { c3: "no-gap" },
};

const view: ExportView = {
  cues: [
    { id: "c1", text: "A door opens.", status: "approved" },
    { id: "c2", text: "The letter is read.", status: "extended" },
    { id: "c3", text: "Rain starts.", status: "approved" },
    { id: "c4", text: "A draft.", status: "draft" },
  ],
  schedule,
};

describe("blocked cues (AC-EXP-1, REQ-EXP-009)", () => {
  it("lists only approved or extended cues that are neither placed nor paused, with the reason", () => {
    expect(blockedCues(view)).toEqual([
      {
        id: "c3",
        text: "Rain starts.",
        reason: "No gap near this shot is long enough for the cue.",
      },
    ]);
  });

  it("lists nothing when the project has no schedule yet", () => {
    expect(blockedCues({ cues: view.cues, schedule: null })).toEqual([]);
  });
});

describe("H96 limit and fallback (AC-EXP-2)", () => {
  it("states the H96 limit and names the Booth player as the fallback", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(view)),
    );
    render(<ExportPanel projectId="p1" />);
    expect(
      screen.getByText(/Browsers do not play a description track by themselves \(W3C H96\)/),
    ).toBeTruthy();
    expect(screen.getByText(/The fallback is the Booth player for this video/)).toBeTruthy();
    expect(screen.getByText(/shows a transcript/)).toBeTruthy();
  });
});

describe("export page loading state", () => {
  it("says the cue placement is loading until the project is read", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    render(<ExportPanel projectId="p1" />);
    expect(screen.getByText("Loading the placement of the cues.")).toBeTruthy();
  });
});

describe("export page (AC-EXP-1)", () => {
  it("disables Export and lists the unplaced cue while the export is blocked", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(view)),
    );
    render(<ExportPanel projectId="p1" />);
    expect(await screen.findByText(/Rain starts\./)).toBeTruthy();
    const button = screen.getByRole("button", { name: "Export WebVTT and sidecar" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps Export enabled and says so when the schedule cannot be read", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 500 })),
    );
    render(<ExportPanel projectId="p1" />);
    expect(await screen.findByText(/could not be read/)).toBeTruthy();
    const button = screen.getByRole("button", { name: "Export WebVTT and sidecar" });
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });
});

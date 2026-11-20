// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const announceAlertMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({
  announce: vi.fn(),
  announceAlert: announceAlertMock,
  notify: vi.fn(),
}));

import { ReviewPanel } from "../components/cues/ReviewPanel";
import { ExportPanel } from "../components/export/ExportPanel";
import { AnalysisProgress } from "../components/progress/AnalysisProgress";
import { SettingsForm } from "../components/settings/SettingsForm";
import { SpeechMap } from "../components/speech/SpeechMap";
import type { StudioData } from "../components/studio/studio-model";

function offline(): Response {
  throw new TypeError("network down");
}

afterEach(() => {
  cleanup();
  announceAlertMock.mockReset();
  vi.unstubAllGlobals();
});

describe("F03: network failures announce the same message they show", () => {
  it("SettingsForm announces the save failure", async () => {
    vi.stubGlobal("fetch", vi.fn(offline));
    render(
      <SettingsForm
        projectId="p1"
        voices={["Joanna"]}
        voiceId={undefined}
        speakingRate={undefined}
        onSaved={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save voice and rate" }));
    const message = "The settings could not be saved. Check the connection.";
    expect(await screen.findByText(message)).toBeTruthy();
    expect(announceAlertMock).toHaveBeenCalledWith(message);
  });

  it("AnalysisProgress announces the request failure", async () => {
    vi.stubGlobal("fetch", vi.fn(offline));
    render(<AnalysisProgress projectId="p1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Start analysis" }));
    const message = "The request could not be sent. Check the connection and try again.";
    expect(await screen.findByText(message)).toBeTruthy();
    expect(announceAlertMock).toHaveBeenCalledWith(message);
  });

  it("ReviewPanel announces the transition failure", async () => {
    vi.stubGlobal("fetch", vi.fn(offline));
    const cue = {
      id: "c1",
      shotId: "s1",
      text: "A door opens.",
      status: "draft" as const,
      duration: 1000,
      version: 1,
    };
    render(<ReviewPanel projectId="p1" cue={cue} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    const message = "The change could not be sent. Check the connection and try again.";
    expect(await screen.findByText(message)).toBeTruthy();
    expect(announceAlertMock).toHaveBeenCalledWith(message);
  });

  it("SpeechMap announces the save failure", async () => {
    vi.stubGlobal("fetch", vi.fn(offline));
    const data: StudioData = {
      project: { title: "Harbour", state: "draft", durationMs: 10_000 },
      cues: [],
      timeline: { version: 1, speech: [], readAloud: [], shots: [] },
      schedule: null,
      videoUrl: null,
    };
    render(<SpeechMap projectId="p1" data={data} onSaved={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Save speech map" }));
    const message = "The speech map could not be saved. Check the connection and try again.";
    expect(await screen.findByText(message)).toBeTruthy();
    expect(announceAlertMock).toHaveBeenCalledWith(message);
  });

  it("ExportPanel announces the export failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/session") return Response.json({ session: { class: "describer" } });
        if (url === "/api/projects/p1") return Response.json({ cues: [], schedule: null });
        return offline();
      }),
    );
    render(<ExportPanel projectId="p1" />);
    const button = await screen.findByRole("button", { name: "Export WebVTT and sidecar" });
    fireEvent.click(button);
    const message = "The export could not be made. Check the connection and try again.";
    expect(await screen.findByText(message)).toBeTruthy();
    expect(announceAlertMock).toHaveBeenCalledWith(message);
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { StageRecord } from "@ghost-narrator/worker";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({
  announce: announceMock,
  announceAlert: vi.fn(),
  notify: vi.fn(),
}));

import { AnalysisProgress } from "../components/progress/AnalysisProgress";
import { StageList } from "../components/progress/StageList";

const NAMES = [
  "probe",
  "shots",
  "title-cards",
  "speech-map",
  "drafts",
  "critic",
  "measure",
  "schedule",
] as const;

function records(
  overrides: Partial<Record<(typeof NAMES)[number], Partial<StageRecord>>> = {},
): StageRecord[] {
  return NAMES.map((name) => ({
    projectId: "p1",
    stage: name,
    state: "waiting" as const,
    failedShots: [],
    updatedAt: "2026-11-13T12:00:00.000Z",
    ...overrides[name],
  }));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  announceMock.mockReset();
});

describe("StageList", () => {
  it("AC-STU-5: shows the eight stages with state text and the error code", () => {
    const stages = records({
      probe: { state: "done" },
      drafts: {
        state: "failed",
        errorCode: "E_VISION_UNAVAILABLE",
        failedShots: [{ shotId: "s3", errorCode: "E_VISION_UNAVAILABLE" }],
      },
    });
    render(<StageList stages={stages} />);
    const list = screen.getByRole("list", { name: "Analysis stages" });
    expect(list.children).toHaveLength(8);
    expect(screen.getByText("Read the video details")).toBeTruthy();
    expect(screen.getByText("(E_VISION_UNAVAILABLE)")).toBeTruthy();
    expect(screen.getByText("Shot s3: E_VISION_UNAVAILABLE")).toBeTruthy();
  });

  it("announces a stage that changes, and does not announce on the first render", () => {
    const { rerender } = render(<StageList stages={records({ shots: { state: "running" } })} />);
    expect(announceMock).not.toHaveBeenCalled();
    rerender(<StageList stages={records({ shots: { state: "done" } })} />);
    expect(announceMock).toHaveBeenCalledWith("Find shots: Done");
  });

  it("does not move focus when the stages update", () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <StageList stages={records()} />
      </>,
    );
    const button = screen.getByRole("button", { name: "Elsewhere" });
    button.focus();
    const { rerender } = render(<StageList stages={records()} />);
    rerender(<StageList stages={records({ drafts: { state: "running" } })} />);
    expect(document.activeElement).toBe(button);
  });
});

describe("AnalysisProgress", () => {
  it("loads the stages and starts a run when the owner presses Start analysis", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, ...(init ? { init } : {}) });
        if (init?.method === "POST") {
          return new Response(JSON.stringify({ run: { active: true, cancelRequested: false } }), {
            status: 202,
          });
        }
        return new Response(JSON.stringify({ stages: records() }), { status: 200 });
      }),
    );
    render(<AnalysisProgress projectId="p1" />);
    const start = await screen.findByRole("button", { name: "Start analysis" });
    fireEvent.click(start);
    await waitFor(() => expect(calls.some((c) => c.init?.method === "POST")).toBe(true));
    const post = calls.find((c) => c.init?.method === "POST");
    expect(post?.url).toBe("/api/projects/p1/analyze");
    expect(announceMock).toHaveBeenCalledWith("Analysis started.");
  });

  it("shows the error code and message from a refused start", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          return new Response(
            JSON.stringify({
              error: {
                code: "E_STATE_ILLEGAL_TRANSITION",
                message: "An analysis run is already active.",
                correlationId: "c",
              },
            }),
            { status: 409 },
          );
        }
        return new Response(JSON.stringify({ stages: records() }), { status: 200 });
      }),
    );
    render(<AnalysisProgress projectId="p1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Start analysis" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "E_STATE_ILLEGAL_TRANSITION: An analysis run is already active.",
    );
  });

  it("offers a retry when a stage has failed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              stages: records({ critic: { state: "failed", errorCode: "E_VISION_UNAVAILABLE" } }),
            }),
            {
              status: 200,
            },
          ),
      ),
    );
    render(<AnalysisProgress projectId="p1" />);
    expect(await screen.findByRole("button", { name: "Retry from the failed stage" })).toBeTruthy();
  });

  it("stops polling and calls onFinished once when the server reports the run ended", async () => {
    let active = true;
    const fetchMock = vi.fn(async () =>
      Response.json({
        stages: records(),
        run: { active, cancelRequested: false, startedAt: "t", updatedAt: "t" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const onFinished = vi.fn();
    render(<AnalysisProgress projectId="p1" onFinished={onFinished} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    active = false;
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1), { timeout: 4000 });
    const calls = fetchMock.mock.calls.length;
    await new Promise((r) => setTimeout(r, 2500));
    expect(fetchMock.mock.calls.length).toBe(calls);
    expect(onFinished).toHaveBeenCalledTimes(1);
  }, 10_000);

  it("resumes polling after a reload while the server reports an active run", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        stages: records(),
        run: { active: true, cancelRequested: false, startedAt: "t", updatedAt: "t" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<AnalysisProgress projectId="p1" />);
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2), {
      timeout: 4000,
    });
  }, 10_000);
});

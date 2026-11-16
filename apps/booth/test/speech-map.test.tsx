// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({
  announce: announceMock,
  announceAlert: vi.fn(),
  notify: vi.fn(),
}));

import { SpeechMap } from "../components/speech/SpeechMap";
import type { StudioData } from "../components/studio/studio-model";
import { scheduleInputFrom } from "../lib/schedule-input";
import { scheduleForClient } from "../lib/useSchedule";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  announceMock.mockReset();
});

const DATA: StudioData = {
  project: { title: "Clip", state: "in-review", durationMs: 60_000 },
  cues: [
    {
      id: "c1",
      shotId: "s1",
      text: "A door opens.",
      status: "approved",
      duration: 900,
      version: 1,
      anchor: 5000,
      confidence: 0.9,
    },
  ],
  timeline: {
    version: 2,
    speech: [
      { id: "sp1", start: 0, end: 2000 },
      { id: "sp2", start: 10_000, end: 12_000 },
    ],
    readAloud: [],
    shots: [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }],
  },
  schedule: null,
  videoUrl: null,
};

/** The spans after the describer moves the end of the first span to 9500 ms. */
const EDITED = [
  { id: "sp1", start: 0, end: 9500 },
  { id: "sp2", start: 10_000, end: 12_000 },
];

/** The core scheduler on the edited spans. The server route calls the same function. */
function scheduleFor(speech: Array<{ id: string; start: number; end: number }>) {
  return scheduleForClient(
    scheduleInputFrom(60_000, { speech, readAloud: [], shots: DATA.timeline.shots }, DATA.cues),
  );
}

function renderMap(onSaved = vi.fn(), onStale = vi.fn()) {
  render(<SpeechMap projectId="p1" data={DATA} onSaved={onSaved} onStale={onStale} />);
  return onSaved;
}

describe("speech map banner and span controls (AC-STU-6)", () => {
  it("explains that detection can miss quiet speech, with a control for each span", () => {
    renderMap();
    expect(screen.getByText(/Speech detection can miss quiet speech/)).toBeTruthy();
    expect(screen.getAllByLabelText("Start (ms)")).toHaveLength(2);
    expect(screen.getAllByLabelText("End (ms)")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Remove speech 2" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add speech span" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save speech map" })).toBeTruthy();
  });

  it("removes a span and adds one after the last span", () => {
    renderMap();
    fireEvent.click(screen.getByRole("button", { name: "Remove speech 2" }));
    expect(screen.getAllByLabelText("Start (ms)")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Add speech span" }));
    const starts = screen.getAllByLabelText("Start (ms)") as HTMLInputElement[];
    const ends = screen.getAllByLabelText("End (ms)") as HTMLInputElement[];
    expect(starts).toHaveLength(2);
    expect(starts[1]?.value).toBe("2000");
    expect(ends[1]?.value).toBe("3000");
  });
});

describe("schedule preview and announcement (AC-STU-4)", () => {
  it("shows the current schedule and announces nothing before an edit", () => {
    renderMap();
    expect(screen.getByText("Schedule preview: 1 placed, 0 not placed, 0 pauses.")).toBeTruthy();
    expect(announceMock).not.toHaveBeenCalled();
  });

  it("updates the preview from the core scheduler and announces the change when the field is left", () => {
    renderMap();
    const end = screen.getAllByLabelText("End (ms)")[0] as HTMLInputElement;
    fireEvent.change(end, { target: { value: "9500" } });
    fireEvent.blur(end);

    const expected = scheduleFor(EDITED);
    expect(expected.ok).toBe(true);
    if (!expected.ok) return;
    const summary = `${expected.value.placed.length} placed, ${expected.value.unplaced.length} not placed, ${expected.value.pauses.length} pauses.`;
    expect(summary).toBe("0 placed, 1 not placed, 0 pauses.");
    expect(screen.getByText(`Schedule preview: ${summary}`)).toBeTruthy();
    expect(announceMock).toHaveBeenCalledWith(`Schedule updated. ${summary}`);
  });

  it("saves the spans with the version it read and announces the schedule the server returned", async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const serverSchedule = scheduleFor(EDITED);
    if (!serverSchedule.ok) throw new Error("the edited spans should schedule");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
        return new Response(
          JSON.stringify({ speech: EDITED, schedule: serverSchedule.value, version: 3 }),
          { status: 200 },
        );
      }),
    );
    const onSaved = renderMap();
    fireEvent.change(screen.getAllByLabelText("End (ms)")[0] as HTMLInputElement, {
      target: { value: "9500" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save speech map" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(calls[0]?.url).toBe("/api/projects/p1/speech");
    expect(calls[0]?.body).toEqual({ version: 2, spans: EDITED });
    expect(announceMock).toHaveBeenLastCalledWith(
      "Speech map saved. Schedule: 0 placed, 1 not placed, 0 pauses.",
    );
  });

  it("shows the refusal from the server and does not report a save", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: "E_VERSION_CONFLICT",
                message: "The speech map changed since you read it. Reload and try again.",
                correlationId: "x",
              },
            }),
            { status: 409 },
          ),
      ),
    );
    const onSaved = renderMap();
    fireEvent.click(screen.getByRole("button", { name: "Save speech map" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "E_VERSION_CONFLICT: The speech map changed since you read it. Reload and try again.",
    );
    expect(onSaved).not.toHaveBeenCalled();
    expect(announceMock).not.toHaveBeenCalledWith(expect.stringMatching(/^Speech map saved/));
  });

  it("asks the page to reload when the server says the map is out of date (audit finding 17)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "E_VERSION_CONFLICT", message: "Changed.", correlationId: "x" } },
          { status: 409 },
        ),
      ),
    );
    const onStale = vi.fn();
    renderMap(vi.fn(), onStale);
    fireEvent.click(screen.getByRole("button", { name: "Save speech map" }));
    await screen.findByRole("alert");
    expect(onStale).toHaveBeenCalledTimes(1);
  });

  it("refuses a span that ends before it starts without sending a request", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    renderMap();
    fireEvent.change(screen.getAllByLabelText("Start (ms)")[0] as HTMLInputElement, {
      target: { value: "3000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save speech map" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "Each span needs a start of 0 or more and an end after its start, in whole milliseconds.",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

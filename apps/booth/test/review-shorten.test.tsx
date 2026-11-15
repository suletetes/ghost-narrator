// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
const alertMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({
  announce: announceMock,
  announceAlert: alertMock,
  notify: vi.fn(),
}));

import { ReviewPanel } from "../components/cues/ReviewPanel";
import type { CueView } from "../components/cues/CueList";
import { isUnplaced } from "../components/studio/studio-model";

// REQ-CRT-003 (A12): the shorter-version action shows only for an approved cue that is unplaced.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  announceMock.mockReset();
});

function cue(over: Partial<CueView> = {}): CueView {
  return {
    id: "c1",
    shotId: "s1",
    text: "A long description of a bell ringing somewhere far away.",
    status: "approved",
    duration: 9000,
    version: 2,
    ...over,
  };
}

describe("shorter version action (A12)", () => {
  it("is offered for an approved cue that is unplaced", () => {
    render(<ReviewPanel projectId="p1" cue={cue()} unplaced onChanged={() => {}} />);
    expect(screen.getByRole("button", { name: "Ask for a shorter version" })).toBeTruthy();
  });

  it("is not offered for a placed cue", () => {
    render(<ReviewPanel projectId="p1" cue={cue()} onChanged={() => {}} />);
    expect(screen.queryByRole("button", { name: "Ask for a shorter version" })).toBeNull();
  });

  it("sends the request, announces the new draft, and refreshes the list", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: "d1" }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const onChanged = vi.fn();
    render(<ReviewPanel projectId="p1" cue={cue()} unplaced onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask for a shorter version" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/api/projects/p1/cues/c1/shorten", { method: "POST" });
    expect(announceMock).toHaveBeenCalledWith(expect.stringContaining("new draft"));
  });

  it("announces a saved change without naming the cue's old status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ cue: {} }, { status: 200 })),
    );
    const onChanged = vi.fn();
    render(<ReviewPanel projectId="p1" cue={cue({ status: "draft" })} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(announceMock).toHaveBeenCalledWith("Approve saved. The cue list is refreshing.");
    expect(announceMock).not.toHaveBeenCalledWith(expect.stringContaining("Cue is now"));
  });

  it("shows the coded error when the server refuses, and does not refresh", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            error: {
              code: "E_CAP_EXCEEDED",
              message: "A cue can have at most 2 shortened drafts.",
            },
          },
          { status: 409 },
        ),
      ),
    );
    const onChanged = vi.fn();
    render(<ReviewPanel projectId="p1" cue={cue()} unplaced onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask for a shorter version" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("E_CAP_EXCEEDED");
    // REQ-A11Y-016: the error is also sent to the assertive alert region.
    expect(alertMock).toHaveBeenCalledWith(expect.stringContaining("E_CAP_EXCEEDED"));
    expect(announceMock).not.toHaveBeenCalledWith(expect.stringContaining("E_CAP_EXCEEDED"));
    expect(onChanged).not.toHaveBeenCalled();
  });
});

describe("isUnplaced", () => {
  const schedule = {
    placed: [{ cueId: "c1", start: 1000, end: 2000 }],
    pauses: [{ cueId: "c2", at: 5000, duration: 2500 }],
  };

  it("is true only for an approved cue with no place and no pause", () => {
    expect(isUnplaced({ id: "c3", status: "approved" }, schedule)).toBe(true);
    expect(isUnplaced({ id: "c1", status: "approved" }, schedule)).toBe(false);
    expect(isUnplaced({ id: "c2", status: "extended" }, schedule)).toBe(false);
    expect(isUnplaced({ id: "c3", status: "draft" }, schedule)).toBe(false);
    expect(isUnplaced({ id: "c3", status: "approved" }, null)).toBe(false);
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({
  announce: announceMock,
  announceAlert: vi.fn(),
  notify: vi.fn(),
}));

import { CueList } from "../components/cues/CueList";
import type { CueView } from "../components/cues/CueList";
import { ReviewPanel } from "../components/cues/ReviewPanel";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  announceMock.mockReset();
});

function cue(over: Partial<CueView> = {}): CueView {
  return {
    id: "c1",
    shotId: "s1",
    text: "A door opens.",
    status: "draft",
    duration: 900,
    version: 3,
    ...over,
  };
}

describe("CueList", () => {
  it("shows status as text with the measured length", () => {
    render(
      <CueList
        cues={[cue({ status: "approved", duration: 1200 })]}
        selectedId={null}
        onSelect={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /Cue 1, Approved, 1200 ms/ })).toBeTruthy();
  });

  it("reports the selected cue with aria-pressed and calls onSelect", () => {
    const onSelect = vi.fn();
    render(<CueList cues={[cue()]} selectedId="c1" onSelect={onSelect} />);
    const button = screen.getByRole("button", { name: /Cue 1, Draft/ });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith("c1");
  });

  it("says so when there are no cues", () => {
    render(<CueList cues={[]} selectedId={null} onSelect={() => {}} />);
    expect(screen.getByText("No cues yet. Analysis creates the drafts.")).toBeTruthy();
  });
});

describe("ReviewPanel actions (lifecycle table)", () => {
  it("shows only the actions the lifecycle allows for a draft", () => {
    render(<ReviewPanel projectId="p1" cue={cue({ status: "draft" })} onChanged={() => {}} />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit text" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reject" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restore to draft" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Extend with a pause" })).toBeNull();
  });

  it("AC-STU-3: shows restore only for a rejected cue", () => {
    render(<ReviewPanel projectId="p1" cue={cue({ status: "rejected" })} onChanged={() => {}} />);
    expect(screen.getByRole("button", { name: "Restore to draft" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reject" })).toBeNull();
  });

  it("sends the read version and a key when Approve is pressed, then reports the change", async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
        return new Response(
          JSON.stringify({ cue: cue({ status: "approved", version: 4 }), decisions: [] }),
          {
            status: 200,
          },
        );
      }),
    );
    const onChanged = vi.fn();
    render(<ReviewPanel projectId="p1" cue={cue()} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(calls[0]?.url).toBe("/api/projects/p1/cues/c1/transition");
    expect(calls[0]?.body).toMatchObject({ action: "approve", version: 3 });
    expect(typeof calls[0]?.body.idempotencyKey).toBe("string");
  });

  it("shows the error code and message from a refused change", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: "E_VERSION_CONFLICT",
                message: "The cue changed since you read it.",
                correlationId: "x",
              },
            }),
            { status: 409 },
          ),
      ),
    );
    render(<ReviewPanel projectId="p1" cue={cue()} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("E_VERSION_CONFLICT: The cue changed since you read it.");
  });

  it("refuses an empty edit before any request", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    render(<ReviewPanel projectId="p1" cue={cue()} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit text" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Description text" }), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save text" }));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Enter the description text.");
  });
});

describe("CueList placement (AC-STU-2)", () => {
  const SCHEDULE = {
    placed: [{ cueId: "c1", start: 1200, end: 2400 }],
    pauses: [{ cueId: "c3", at: 3000, duration: 800 }],
    reasons: { c2: "no-gap" as const },
  };

  it("AC-STU-2: shows the window a placed cue occupies", () => {
    render(
      <CueList
        cues={[cue({ id: "c1", status: "approved", duration: 1200 })]}
        selectedId={null}
        onSelect={() => {}}
        schedule={SCHEDULE}
      />,
    );
    expect(screen.getByText("Window 0:01.200 to 0:02.400.")).toBeTruthy();
  });

  it("AC-STU-2: shows the pause window for an extended cue", () => {
    render(
      <CueList
        cues={[cue({ id: "c3", status: "extended" })]}
        selectedId={null}
        onSelect={() => {}}
        schedule={SCHEDULE}
      />,
    );
    expect(screen.getByText("Pause window 0:03.000 to 0:03.800.")).toBeTruthy();
  });

  it("AC-STU-2: shows the reason for an approved cue the scheduler did not place", () => {
    render(
      <CueList
        cues={[cue({ id: "c2", status: "approved" })]}
        selectedId={null}
        onSelect={() => {}}
        schedule={SCHEDULE}
      />,
    );
    expect(
      screen.getByText("Not placed: No gap near this shot is long enough for the cue."),
    ).toBeTruthy();
  });

  it("AC-STU-2: says a draft has no window yet, and says so when there is no schedule", () => {
    render(
      <CueList
        cues={[cue({ id: "c4", status: "draft" })]}
        selectedId={null}
        onSelect={() => {}}
        schedule={SCHEDULE}
      />,
    );
    expect(screen.getByText("No window yet.")).toBeTruthy();
    cleanup();
    render(<CueList cues={[cue({ status: "approved" })]} selectedId={null} onSelect={() => {}} />);
    expect(screen.getByText("No window yet.")).toBeTruthy();
  });
});

describe("ReviewPanel instruction flag (REQ-SEC-023)", () => {
  it("shows the flag as text and says the status did not change", () => {
    render(<ReviewPanel projectId="p1" cue={cue()} instructionFlagged onChanged={() => {}} />);
    expect(
      screen.getByText(/Flagged for review: the text contains a listed instruction phrase/),
    ).toBeTruthy();
    expect(screen.getByText(/the status did not change/)).toBeTruthy();
  });

  it("shows no flag text for a cue the server did not flag", () => {
    render(<ReviewPanel projectId="p1" cue={cue()} onChanged={() => {}} />);
    expect(screen.queryByText(/Flagged for review/)).toBeNull();
  });
});

describe("stale data recovery (audit finding 17)", () => {
  it("reloads once when the server reports a version conflict", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "E_VERSION_CONFLICT", message: "Changed.", correlationId: "x" } },
          { status: 409 },
        ),
      ),
    );
    const onChanged = vi.fn();
    render(<ReviewPanel projectId="p1" cue={cue({ status: "draft" })} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await screen.findByRole("alert");
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("does not reload for an error that is not about stale data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "E_RATE_LIMITED", message: "Wait.", correlationId: "x" } },
          { status: 429 },
        ),
      ),
    );
    const onChanged = vi.fn();
    render(<ReviewPanel projectId="p1" cue={cue({ status: "draft" })} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await screen.findByRole("alert");
    expect(onChanged).not.toHaveBeenCalled();
  });
});

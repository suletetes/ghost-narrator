// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/announce", () => ({ announce: vi.fn(), announceAlert: vi.fn(), notify: vi.fn() }));

import { ProjectLibrary } from "../components/projects/ProjectLibrary";
import { StudioView } from "../components/studio/StudioView";

// AC-STU-10 (REQ-STU-026): every data view shows loading, empty, error and partial states.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** A request that never settles, so the view stays in its loading state. */
function pending(): Promise<Response> {
  return new Promise<Response>(() => {});
}

/** The library gates its form on the session class. These tests exercise a describer session. */
function asDescriber(
  fetchMock: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) === "/api/session") {
      return Response.json({ session: { class: "describer" } });
    }
    return fetchMock(input, init);
  });
}

describe("project library states (AC-STU-10)", () => {
  it("shows a loading message until the project list arrives", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => pending()),
    );
    render(<ProjectLibrary />);
    expect(screen.getByText("Loading projects.")).toBeTruthy();
  });

  it("shows the server error with a retry that loads the list", async () => {
    const fetchMock = vi
      .fn<(input: RequestInfo | URL) => Promise<Response>>()
      .mockImplementationOnce(async () =>
        Response.json(
          { error: { code: "E_INTERNAL", message: "The list is unavailable." } },
          { status: 500 },
        ),
      )
      .mockImplementationOnce(async () =>
        Response.json({
          projects: [{ id: "p1", title: "Harbour", state: "draft", clipLengthMs: 0, owned: true }],
        }),
      );
    vi.stubGlobal("fetch", asDescriber(fetchMock));
    render(<ProjectLibrary />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("E_INTERNAL: The list is unavailable.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Harbour")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows a connection message when the list request fails to send", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network down");
      }),
    );
    render(<ProjectLibrary />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Check the connection");
  });

  it("shows the empty message when the account has no projects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ projects: [] })),
    );
    render(<ProjectLibrary />);
    expect(await screen.findByText("No projects yet. Create one above to start.")).toBeTruthy();
  });
});

function studioBody(durationMs: number) {
  return {
    project: { title: "Harbour", state: "draft", durationMs },
    cues: [],
    timeline: { version: 0, speech: [], readAloud: [], shots: [] },
    schedule: null,
    videoUrl: null,
    voices: [],
  };
}

describe("studio states (AC-STU-10)", () => {
  it("shows a loading message until the project arrives", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => pending()),
    );
    render(<StudioView projectId="p1" />);
    expect(screen.getByText("Loading project.")).toBeTruthy();
  });

  it("shows the server error and no project content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === "/api/projects/p1") {
          return Response.json(
            { error: { code: "E_NOT_FOUND", message: "Project not found." } },
            { status: 404 },
          );
        }
        return pending();
      }),
    );
    render(<StudioView projectId="p1" />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("E_NOT_FOUND: Project not found.");
    expect(screen.queryByText("Loading project.")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Timeline" })).toBeNull();
  });

  it("shows the timeline placeholder while the clip has no duration yet (partial state)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === "/api/projects/p1") return Response.json(studioBody(0));
        return pending();
      }),
    );
    render(<StudioView projectId="p1" />);
    expect(
      await screen.findByText("The timeline appears after the clip is analyzed."),
    ).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Timeline" })).toBeTruthy());
  });

  it("names the scheduler error when the schedule could not be computed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === "/api/projects/p1") {
          return Response.json({
            ...studioBody(10_000),
            scheduleError: { code: "E_VALIDATION", message: "Speech span 1 ends after the clip." },
          });
        }
        return pending();
      }),
    );
    render(<StudioView projectId="p1" />);
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.map((a) => a.textContent).join(" ")).toContain(
      "The schedule could not be computed (E_VALIDATION: Speech span 1 ends after the clip.)",
    );
  });
});

describe("ProjectLibrary pages (audit, project list pagination)", () => {
  it("loads the next page with the cursor and adds it to the list", async () => {
    const item = (id: string, title: string) => ({
      id,
      title,
      state: "created",
      clipLengthMs: 0,
      owned: true,
    });
    const fetchMock = vi.fn(async (url: string) =>
      url.includes("cursor=50")
        ? Response.json({ projects: [item("b", "Second page")], nextCursor: null })
        : Response.json({ projects: [item("a", "First page")], nextCursor: "50" }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<ProjectLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "Load more projects" }));
    expect(await screen.findByText("Second page")).toBeTruthy();
    expect(screen.getByText("First page")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Load more projects" })).toBeNull();
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/announce", () => ({ announce: vi.fn(), announceAlert: vi.fn(), notify: vi.fn() }));

import { ProjectLibrary } from "../components/projects/ProjectLibrary";

// AC-LIST-2 (REQ-ING-004, REQ-ING-008): a rejected file shows the error code and a plain message.
// The page never shows a raw response body or a stack trace.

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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Fills in the title and chooses a file, then submits the form. */
async function submitClip(file: File) {
  const { container } = render(<ProjectLibrary />);
  await waitFor(() => expect(screen.getByText("No projects yet. Create one above to start.")));
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Harbour clip" } });
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Create project and upload" }));
}

function postsTo(fetchMock: ReturnType<typeof vi.fn>): string[] {
  return fetchMock.mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "POST")
    .map(([url]) => String(url));
}

describe("rejected upload (AC-LIST-2)", () => {
  it("refuses a file of the wrong type before any request, with a plain message", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/projects") return Response.json({ projects: [] });
      throw new Error(`unexpected request ${String(input)}`);
    });
    vi.stubGlobal("fetch", asDescriber(fetchMock));
    await submitClip(new File(["x"], "notes.pdf", { type: "application/pdf" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "The file must be an MP4 or WebM video.",
    );
    expect(postsTo(fetchMock)).toEqual([]);
  });

  it.each([
    ["E_INGEST_TOO_LARGE", "The video is larger than the upload limit."],
    ["E_INGEST_UNSUPPORTED", "The container could not be read as video."],
  ])("shows %s and its message when the server refuses the upload", async (code, message) => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/projects" && init?.method === "POST") {
        return Response.json({ project: { id: "p1" } }, { status: 201 });
      }
      if (url === "/api/projects/p1/upload-url") {
        return Response.json({ error: { code, message } }, { status: 422 });
      }
      return Response.json({ projects: [] });
    });
    vi.stubGlobal("fetch", asDescriber(fetchMock));
    await submitClip(new File(["x"], "clip.mp4", { type: "video/mp4" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(`${code}: ${message}`);
    expect(alert.textContent).toContain("The project was created, but the upload could not start.");
    expect(alert.textContent).not.toMatch(/stack|<html|Error:/i);
  });

  it("shows a status line, not the raw body, when the failure is not JSON", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === "/api/projects" && init?.method === "POST") {
        return new Response("<html>at handler (server.js:12)</html>", { status: 500 });
      }
      return Response.json({ projects: [] });
    });
    vi.stubGlobal("fetch", asDescriber(fetchMock));
    await submitClip(new File(["x"], "clip.mp4", { type: "video/mp4" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Request failed with status 500.");
    expect(alert.textContent).not.toMatch(/<html|server\.js/);
  });

  it("shows a plain message, not the browser's text, when the request cannot be sent", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === "/api/projects" && init?.method === "POST") {
        throw new TypeError("Failed to fetch");
      }
      return Response.json({ projects: [] });
    });
    vi.stubGlobal("fetch", asDescriber(fetchMock));
    await submitClip(new File(["x"], "clip.mp4", { type: "video/mp4" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "The request could not be sent. Check the connection and try again.",
    );
  });
});

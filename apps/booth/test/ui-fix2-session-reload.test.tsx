// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudioView } from "../components/studio/StudioView";
import { ExportPanel } from "../components/export/ExportPanel";

vi.mock("../src/announce", () => ({ announce: vi.fn(), announceAlert: vi.fn(), notify: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function studioBody(title: string) {
  return {
    project: { title, state: "draft", durationMs: 10_000 },
    cues: [
      {
        id: "c1",
        shotId: "s1",
        text: "A door opens.",
        status: "draft",
        duration: 1000,
        version: 1,
      },
    ],
    timeline: { version: 1, speech: [], readAloud: [], shots: [] },
    schedule: null,
    videoUrl: null,
    voices: [],
  };
}

describe("F05: overlapping studio reloads", () => {
  it("keeps the newest response when an older one resolves later", async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/session") return Response.json({ session: { class: "describer" } });
        if (url === "/api/projects/p1") return first.promise;
        if (url === "/api/projects/p2") return second.promise;
        throw new Error(`unexpected request ${url}`);
      }),
    );

    const { rerender } = render(<StudioView projectId="p1" />);
    rerender(<StudioView projectId="p2" />);

    await act(async () => {
      second.resolve(Response.json(studioBody("Newer title")));
    });
    expect(screen.getAllByText("Newer title").length).toBeGreaterThan(0);

    await act(async () => {
      first.resolve(Response.json(studioBody("Older title")));
    });
    expect(screen.queryByText("Older title")).toBeNull();
    expect(screen.getAllByText("Newer title").length).toBeGreaterThan(0);
  });
});

describe("F07: a failed or unknown session read fails closed", () => {
  it("gates the studio when the session request throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/session") throw new Error("offline");
        if (url === "/api/projects/p1") return Response.json(studioBody("Harbour"));
        throw new Error(`unexpected request ${url}`);
      }),
    );

    render(<StudioView projectId="p1" />);
    expect(await screen.findByText(/Invite required to change cues or settings/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Settings$/ })).toBeNull();
  });

  it("gates the studio when the session class is not a describer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/session") return Response.json({ session: { class: "unknown" } });
        if (url === "/api/projects/p1") return Response.json(studioBody("Harbour"));
        throw new Error(`unexpected request ${url}`);
      }),
    );

    render(<StudioView projectId="p1" />);
    expect(await screen.findByText(/Invite required to change cues or settings/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Settings$/ })).toBeNull();
  });

  it("gates the export mix when the session request is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/session") return new Response(null, { status: 500 });
        if (url === "/api/projects/p1") return Response.json({ cues: [], schedule: null });
        throw new Error(`unexpected request ${url}`);
      }),
    );

    render(<ExportPanel projectId="p1" />);
    expect(await screen.findByRole("button", { name: "Export WebVTT and sidecar" })).toBeTruthy();
    const mix = screen.getByRole("checkbox", { name: /Include the audio mix/ }) as HTMLInputElement;
    expect(mix.disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Get an invite code" })).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectLibrary } from "../components/projects/ProjectLibrary";
import { ACCESS_EVENT } from "../components/session/AccessControl";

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

const item = (id: string, title: string) => ({
  id,
  title,
  state: "created",
  clipLengthMs: 0,
  owned: true,
});

describe("F06: Load more cannot duplicate projects", () => {
  it("disables the button and ignores a second click while a page is in flight", async () => {
    const page = deferred<Response>();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/session") return Response.json({ session: { class: "describer" } });
      if (url === "/api/projects")
        return Response.json({ projects: [item("a", "First page")], nextCursor: "50" });
      if (url === "/api/projects?cursor=50") return page.promise;
      throw new Error(`unexpected request ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ProjectLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "Load more projects" }));

    const busy = await screen.findByRole("button", { name: "Loading more projects" });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(busy);

    await act(async () => {
      page.resolve(Response.json({ projects: [item("b", "Second page")], nextCursor: null }));
    });
    expect(await screen.findByText("Second page")).toBeTruthy();
    expect(screen.getAllByText("Second page")).toHaveLength(1);
    const cursorCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes("cursor="));
    expect(cursorCalls).toHaveLength(1);
  });

  it("drops a page that returns after a reload has replaced the list", async () => {
    const page = deferred<Response>();
    let listCall = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/session") return Response.json({ session: { class: "describer" } });
        if (url === "/api/projects") {
          listCall += 1;
          return Response.json({
            projects: [item("a", `List ${listCall}`)],
            nextCursor: "50",
          });
        }
        if (url === "/api/projects?cursor=50") return page.promise;
        throw new Error(`unexpected request ${url}`);
      }),
    );

    render(<ProjectLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "Load more projects" }));
    await act(async () => {
      window.dispatchEvent(new Event(ACCESS_EVENT));
    });
    expect(await screen.findByText("List 2")).toBeTruthy();

    await act(async () => {
      page.resolve(Response.json({ projects: [item("b", "Late page")], nextCursor: null }));
    });
    expect(screen.queryByText("Late page")).toBeNull();
    expect(screen.getAllByText("List 2")).toHaveLength(1);
  });
});

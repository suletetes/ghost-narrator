// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportPanel } from "../components/export/ExportPanel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("F07/BUG-011: a visitor can export VTT + sidecar but not the audio mix", () => {
  it("enables Export, disables the mix checkbox and links to /app", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/session") return Response.json({ session: { class: "visitor" } });
        if (url === "/api/projects/p1") return Response.json({ cues: [], schedule: null });
        return new Response(null, { status: 404 });
      }),
    );
    render(<ExportPanel projectId="p1" />);

    const button = await screen.findByRole("button", { name: "Export WebVTT and sidecar" });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    const mix = screen.getByRole("checkbox", { name: /Include the audio mix/ });
    expect((mix as HTMLInputElement).disabled).toBe(true);
    const link = screen.getByRole("link", { name: "Get an invite code" });
    expect(link.getAttribute("href")).toBe("/app");
  });
});

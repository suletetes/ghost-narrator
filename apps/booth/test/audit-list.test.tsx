// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuditList } from "../components/audit/AuditList";

// REQ-AUD-004. The audit page offers the JSON download and requests the redacted format.

const PROJECT = "0123456789abcdef0123456789abcdef";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AuditList download", () => {
  it("links to the JSON download of this project's audit log", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ decisions: [] })),
    );
    render(<AuditList projectId={PROJECT} />);
    const link = screen.getByRole("link", { name: "Download the audit log as JSON" });
    expect(link.getAttribute("href")).toBe(`/api/projects/${PROJECT}/audit?format=json`);
    expect(link.hasAttribute("download")).toBe(true);
    await waitFor(() => expect(screen.getByText("No decisions recorded yet.")).toBeTruthy());
  });

  it("AC-AUD-1: lists each decision in order with time, cue, action, status change and actor, and offers no edit control", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          decisions: [
            {
              id: "d1",
              cueId: "c1",
              action: "approve",
              actor: "describer:abc",
              at: "2026-11-13T10:00:00.000Z",
              from: "draft",
              to: "approved",
            },
            {
              id: "d2",
              cueId: "c1",
              action: "reject",
              actor: "describer:abc",
              at: "2026-11-13T10:05:00.000Z",
              from: "approved",
              to: "rejected",
              note: "Too long",
            },
          ],
        }),
      ),
    );
    render(<AuditList projectId={PROJECT} />);
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    const cellsOf = (row: HTMLElement) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent);
    expect(cellsOf(rows[1])).toEqual([
      "2026-11-13T10:00:00.000Z",
      "c1",
      "approve",
      "draft to approved",
      "describer:abc",
      "",
    ]);
    expect(cellsOf(rows[2])).toEqual([
      "2026-11-13T10:05:00.000Z",
      "c1",
      "reject",
      "approved to rejected",
      "describer:abc",
      "Too long",
    ]);
    expect(within(table).queryAllByRole("button")).toHaveLength(0);
    expect(within(table).queryAllByRole("textbox")).toHaveLength(0);
  });
});

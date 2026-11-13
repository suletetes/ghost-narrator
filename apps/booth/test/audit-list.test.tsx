// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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
});

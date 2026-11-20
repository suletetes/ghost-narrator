// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccessControl } from "../components/session/AccessControl";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("F02: a failed session read keeps the invite entry point", () => {
  it("shows the error, the invite button and a Retry that reloads the session", async () => {
    const fetchMock = vi
      .fn<(input: RequestInfo | URL) => Promise<Response>>()
      .mockImplementationOnce(async () =>
        Response.json(
          { error: { code: "E_INTERNAL", message: "Session read failed." } },
          { status: 500 },
        ),
      )
      .mockImplementationOnce(async () => Response.json({ session: { class: "visitor" } }));
    vi.stubGlobal("fetch", fetchMock);

    render(<AccessControl />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("E_INTERNAL: Session read failed.");
    expect(alert.textContent).toContain("Access is unavailable.");
    expect(screen.getByRole("button", { name: "Enter invite code" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("button", { name: "Enter invite code" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows a connection message when the session request cannot be sent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network down");
      }),
    );
    render(<AccessControl />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Check the connection");
    expect(screen.getByRole("button", { name: "Enter invite code" })).toBeTruthy();
  });
});

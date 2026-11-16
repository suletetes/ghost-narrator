// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccessControl } from "../components/session/AccessControl";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AccessControl (audit finding 6)", () => {
  it("lets a visitor enter the invite code and then shows Describer", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url === "/api/session"
        ? Response.json({ session: { class: "visitor" } })
        : Response.json({ session: { class: "describer" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessControl />);
    fireEvent.click(await screen.findByRole("button", { name: "Enter invite code" }));
    fireEvent.change(screen.getByLabelText("Invite code"), { target: { value: "the-code" } });
    fireEvent.click(screen.getByRole("button", { name: /Use code/ }));
    expect(await screen.findByText("Describer")).toBeTruthy();
    const post = fetchMock.mock.calls.find(([url]) => url === "/api/session/invite");
    expect(post).toBeTruthy();
  });

  it("ties a refused code to the field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === "/api/session"
          ? Response.json({ session: { class: "visitor" } })
          : Response.json(
              { error: { code: "E_AUTH_INVITE", message: "The invite code is not correct." } },
              { status: 401 },
            ),
      ),
    );
    render(<AccessControl />);
    fireEvent.click(await screen.findByRole("button", { name: "Enter invite code" }));
    fireEvent.change(screen.getByLabelText("Invite code"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /Use code/ }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/E_AUTH_INVITE/);
    await waitFor(() =>
      expect(screen.getByLabelText("Invite code").getAttribute("aria-describedby")).toBe(alert.id),
    );
  });
});

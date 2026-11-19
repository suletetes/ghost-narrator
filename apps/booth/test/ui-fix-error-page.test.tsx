// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({
  announce: announceMock,
  announceAlert: vi.fn(),
  notify: vi.fn(),
}));

import ErrorPage from "../app/error";

beforeEach(() => {
  // An insecure context has no clipboard API at all.
  Reflect.deleteProperty(navigator, "clipboard");
});

afterEach(() => {
  cleanup();
  announceMock.mockReset();
});

describe("F08: copy correlation id without a clipboard API", () => {
  it("announces manual copy and leaves the id selectable", () => {
    render(<ErrorPage error={new Error("boom")} reset={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy id" }));
    expect(announceMock).toHaveBeenCalledWith(
      "The correlation code could not be copied. Select it and copy it by hand.",
    );
    const id = screen.getByText("err-local-session");
    expect(id.style.userSelect).toBe("text");
  });
});

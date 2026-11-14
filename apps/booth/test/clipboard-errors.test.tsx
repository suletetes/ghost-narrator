// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
const notifyMock = vi.hoisted(() => vi.fn());
vi.mock("../src/announce", () => ({
  announce: announceMock,
  announceAlert: vi.fn(),
  notify: notifyMock,
}));

import ErrorPage from "../app/error";
import StatesPage from "../app/states/page";

// A clipboard that refuses the write, as a browser does when permission is denied. The page must
// report the failure and must not leave a rejected promise behind.
function refusingClipboard() {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: vi.fn(() => Promise.reject(new Error("denied"))) },
    configurable: true,
  });
}

afterEach(() => {
  cleanup();
  announceMock.mockReset();
  notifyMock.mockReset();
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("clipboard refusal is reported, not left unhandled", () => {
  it("the error page says the correlation id was not copied", async () => {
    refusingClipboard();
    render(<ErrorPage error={new Error("boom")} reset={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy id" }));
    await waitFor(() =>
      expect(announceMock).toHaveBeenCalledWith(
        "The correlation code could not be copied. Select it and copy it by hand.",
      ),
    );
    expect(announceMock).not.toHaveBeenCalledWith("Correlation code copied to clipboard.");
  });

  it("the system states page says the details were not copied", async () => {
    refusingClipboard();
    render(<StatesPage />);
    fireEvent.click(screen.getByRole("button", { name: "Copy details" }));
    await waitFor(() => expect(notifyMock).toHaveBeenCalledWith("Details could not be copied."));
    expect(notifyMock).not.toHaveBeenCalledWith("Details copied.");
  });
});

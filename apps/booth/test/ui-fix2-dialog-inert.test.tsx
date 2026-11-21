// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "../components/ui/Dialog";

afterEach(cleanup);

describe("F08: a modal dialog hides the page behind it", () => {
  it("marks sibling content inert and aria-hidden, then restores it on close", () => {
    const { container, unmount } = render(
      <div>
        <button type="button">Outside</button>
        <Dialog title="A dialog" onClose={vi.fn()}>
          <button type="button">Inside</button>
        </Dialog>
      </div>,
    );

    // Queried directly: an aria-hidden button is no longer in the accessibility tree.
    const outside = container.querySelector("button") as HTMLButtonElement;
    expect(outside.textContent).toBe("Outside");
    expect(outside.hasAttribute("inert")).toBe(true);
    expect(outside.getAttribute("aria-hidden")).toBe("true");
    expect(document.activeElement?.textContent).toBe("Inside");

    unmount();
    expect(outside.hasAttribute("inert")).toBe(false);
    expect(outside.getAttribute("aria-hidden")).toBeNull();
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Accordion } from "../components/ui/Accordion";
import { Button, LinkButton } from "../components/ui/Button";
import { Tabs } from "../components/ui/Tabs";

afterEach(cleanup);

describe("Tabs", () => {
  const items = [
    { id: "a", label: "First", panel: <p>Panel A</p> },
    { id: "b", label: "Second", panel: <p>Panel B</p> },
    { id: "c", label: "Third", panel: <p>Panel C</p> },
  ];

  it("selects the next tab with the right arrow and wraps from the last to the first", () => {
    render(<Tabs label="Steps" items={items} />);
    const first = screen.getByRole("tab", { name: "First" });
    expect(first.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Second" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Panel B")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Second" }), { key: "End" });
    fireEvent.keyDown(screen.getByRole("tab", { name: "Third" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "First" }).getAttribute("aria-selected")).toBe("true");
  });

  it("keeps only the selected tab in the tab order", () => {
    render(<Tabs label="Steps" items={items} />);
    expect(screen.getByRole("tab", { name: "First" }).getAttribute("tabindex")).toBe("0");
    expect(screen.getByRole("tab", { name: "Second" }).getAttribute("tabindex")).toBe("-1");
  });
});

describe("Accordion", () => {
  it("opens and closes an item and reports it with aria-expanded", () => {
    render(<Accordion items={[{ id: "q", title: "A question", content: <p>The answer</p> }]} />);
    const button = screen.getByRole("button", { name: /A question/ });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("The answer")).toBeTruthy();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("Button and LinkButton", () => {
  it("shows the sublabel inside the accessible name of a link", () => {
    render(
      <LinkButton href="/demo" sublabel="Sample clip" arrow>
        Open the demo
      </LinkButton>,
    );
    const link = screen.getByRole("link", { name: /Open the demo/ });
    expect(link.getAttribute("href")).toBe("/demo");
    expect(link.textContent).toContain("Sample clip");
  });

  it("marks a loading button busy and keeps type button by default", () => {
    render(<Button loading>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("type")).toBe("button");
  });
});

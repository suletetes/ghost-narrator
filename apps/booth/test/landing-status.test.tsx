// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import AboutPage from "../app/about/page";
import HomePage from "../app/page";

// The landing page Status section and the About build status table must agree. Each landing item
// names a task id and an owner in parentheses. The badge of its panel is its status. The About row
// for the same task must carry the same status and owner. Every About row that is not Done must
// appear on the landing page.

afterEach(() => {
  cleanup();
});

interface StatusRow {
  task: string;
  status: string;
  owner: string;
}

function aboutRows(container: HTMLElement): StatusRow[] {
  const section = [...container.querySelectorAll("section")].find(
    (s) => s.querySelector("h2")?.textContent === "Build status",
  );
  if (!section) throw new Error("The about page has no Build status section.");
  return [...section.querySelectorAll("tbody tr")].map((row) => {
    const cells = row.querySelectorAll("td");
    return {
      task: cells[0]?.textContent?.trim() ?? "",
      status: cells[2]?.textContent?.trim() ?? "",
      owner: cells[3]?.textContent?.trim() ?? "",
    };
  });
}

function landingItems(container: HTMLElement): StatusRow[] {
  const section = [...container.querySelectorAll("section")].find(
    (s) => s.querySelector("h2")?.textContent === "Status",
  );
  if (!section) throw new Error("The landing page has no Status section.");
  const items: StatusRow[] = [];
  for (const panel of section.querySelectorAll(".gn-panel")) {
    const status = panel.querySelector(".gn-badge")?.textContent?.trim() ?? "";
    for (const li of panel.querySelectorAll("li")) {
      const text = li.textContent?.trim() ?? "";
      const match = /\((BS-T\d{2}|T-\d{3}), ([^)]+)\)$/.exec(text);
      if (!match) throw new Error(`Landing item has no task id and owner: ${text}`);
      items.push({ task: match[1] ?? "", status, owner: match[2] ?? "" });
    }
  }
  return items;
}

describe("landing page status agrees with the About build status (AC-ABOUT-1)", () => {
  it("shows no Planned badge and no missing owner in the Status section", () => {
    const { container } = render(<HomePage />);
    const section = [...container.querySelectorAll("section")].find(
      (s) => s.querySelector("h2")?.textContent === "Status",
    );
    const text = section?.textContent ?? "";
    expect(text).not.toContain("Planned");
    expect(text).not.toContain("No owner yet");
  });

  it("gives every landing item the status and owner of its About row", () => {
    const home = render(<HomePage />);
    const items = landingItems(home.container);
    expect(items.length).toBeGreaterThan(0);
    home.unmount();

    const about = render(<AboutPage />);
    const rows = aboutRows(about.container);
    for (const item of items) {
      const row = rows.find((r) => r.task === item.task);
      expect(row, item.task).toBeDefined();
      expect(row?.status, item.task).toBe(item.status);
      expect(row?.owner, item.task).toBe(item.owner);
    }
  });

  it("lists on the landing page every About row that is not Done", () => {
    const about = render(<AboutPage />);
    const pending = aboutRows(about.container).filter((r) => r.status !== "Done");
    about.unmount();
    expect(pending.length).toBeGreaterThan(0);

    const home = render(<HomePage />);
    const tasks = new Set(landingItems(home.container).map((item) => item.task));
    for (const row of pending) {
      expect(tasks.has(row.task), row.task).toBe(true);
    }
  });
});

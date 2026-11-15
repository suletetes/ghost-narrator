// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import AboutPage from "../app/about/page";

// AC-ABOUT-1 (booth-studio requirements). Each row of the About build status table names a task id,
// a status and an owner. The task id must be a heading in a spec task list, which is the status
// source. The status must be one the page defines, so a row cannot say Planned for built work.
// Paths are relative to the repository root, where npm runs the tests.

const TASK_LISTS = [
  readFileSync(join(process.cwd(), ".kiro/specs/booth-studio/tasks.md"), "utf8"),
  readFileSync(join(process.cwd(), ".kiro/specs/ghost-narrator/tasks.md"), "utf8"),
];
const ALLOWED_STATUS = ["Done", "Built, not deployed"];

afterEach(() => {
  cleanup();
});

function buildStatusRows(
  container: HTMLElement,
): { task: string; status: string; owner: string }[] {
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

function isDefinedTask(task: string): boolean {
  return TASK_LISTS.some((text) => new RegExp(`^#{2,3} ${task} `, "m").test(text));
}

describe("about page build status (AC-ABOUT-1)", () => {
  it("lists every build row with a task id that the spec task lists define", () => {
    const { container } = render(<AboutPage />);
    const rows = buildStatusRows(container);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.task, row.task).toMatch(/^(?:BS-T|T-)\d{2,3}$/);
      expect(isDefinedTask(row.task), row.task).toBe(true);
    }
  });

  it("gives every row a status the page defines and a non-empty owner", () => {
    const { container } = render(<AboutPage />);
    for (const row of buildStatusRows(container)) {
      expect(ALLOWED_STATUS, row.task).toContain(row.status);
      expect(row.owner, row.task).not.toBe("");
    }
  });

  it("labels the link to the project list Projects, not Audit log", () => {
    const { container } = render(<AboutPage />);
    const labels = [...container.querySelectorAll("a")]
      .filter((a) => a.getAttribute("href") === "/app")
      .map((a) => a.textContent?.trim());
    expect(labels).toContain("Projects");
    expect(labels).not.toContain("Audit log");
  });

  it("reads BS-T11 and BS-T13 as built, not deployed (tasks.md keeps them Planned until accepted)", () => {
    const { container } = render(<AboutPage />);
    const rows = buildStatusRows(container);
    for (const task of ["BS-T11", "BS-T13"]) {
      expect(rows.find((row) => row.task === task)?.status, task).toBe("Built, not deployed");
    }
  });
});

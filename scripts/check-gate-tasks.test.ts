import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import * as report from "./report-task-status.mjs";

const root = path.resolve(__dirname, "..");
const read = (rel: string): string => readFileSync(path.join(root, rel), "utf8");

const ids = Array.from({ length: 11 }, (_, i) => `T-GATE-${String(i + 1).padStart(2, "0")}`);

const requiredHeadings = [
  "## Read first",
  "## Goal",
  "## Gate item",
  "## Prerequisites",
  "## Files to create or edit",
  "## Steps",
  "## Acceptance criteria",
  "## Verification commands",
  "## Time box",
  "## Risks and stop rule",
  "## Evidence to save",
  "## Commit suggestions",
  "## Rules for this task",
];

describe("gate task packets", () => {
  const index = read("docs/GATE-TASKS.md");

  it("has exactly the expected packet files", () => {
    const files = readdirSync(path.join(root, "docs", "kiro-prompts"))
      .filter((f) => f.endsWith(".md"))
      .sort();
    expect(files).toEqual(ids.map((id) => `${id}.md`));
  });

  it.each(ids)("%s appears in the index with a link to its prompt", (id) => {
    expect(index).toContain(`| ${id} |`);
    expect(index).toContain(`(kiro-prompts/${id}.md)`);
    expect(index).toContain(`### ${id} `);
  });

  it.each(ids)("%s has every required heading, in order", (id) => {
    const text = read(`docs/kiro-prompts/${id}.md`);
    expect(text.startsWith(`# ${id}: `)).toBe(true);
    let last = -1;
    for (const heading of requiredHeadings) {
      const at = text.indexOf(`\n${heading}\n`);
      expect(at, `${id} is missing "${heading}"`).toBeGreaterThan(-1);
      expect(at, `${id} has "${heading}" out of order`).toBeGreaterThan(last);
      last = at;
    }
  });

  it.each(ids)("%s names a time box, a gate item and a commit identity rule", (id) => {
    const text = read(`docs/kiro-prompts/${id}.md`);
    expect(text).toMatch(/^- \*\*Time box:\*\* [0-9.]+ hours$/m);
    expect(text).toMatch(/^- \*\*Gate item:\*\* .+/m);
    expect(text).toMatch(/^- \*\*Maps to:\*\* .+/m);
    expect(text).toContain("suletetes");
    expect(text).toContain("Co-authored-by");
    const steps = text.split("\n## Steps\n")[1]?.split("\n## ")[0] ?? "";
    expect(steps).toMatch(/^1\. /m);
  });

  it("every dependency named in a packet is another packet", () => {
    for (const id of ids) {
      const line = /^- \*\*Depends on:\*\* (.+)$/m.exec(read(`docs/kiro-prompts/${id}.md`))?.[1];
      expect(line, `${id} has no Depends on line`).toBeTruthy();
      for (const dep of line?.match(/T-GATE-\d{2}/g) ?? []) {
        expect(ids).toContain(dep);
        expect(Number(dep.slice(-2))).not.toBe(Number(id.slice(-2)));
      }
    }
  });

  it("the dependency order lists a packet only after its dependencies", () => {
    const rows = index.split("\n").filter((l) => /^\| \d+ \| T-GATE-\d{2} \|/.test(l));
    expect(rows).toHaveLength(ids.length);
    const seen = new Set<string>();
    for (const row of rows) {
      const cells = row.split("|").map((c) => c.trim());
      const id = cells[2] as string;
      for (const dep of cells[6]?.match(/T-GATE-\d{2}/g) ?? []) {
        expect(seen.has(dep), `${id} listed before ${dep}`).toBe(true);
      }
      seen.add(id);
    }
  });

  it("every umbrella task a packet maps to exists in tasks.md", () => {
    const tasks = read(".kiro/specs/ghost-narrator/tasks.md");
    for (const id of ids) {
      const maps = /^- \*\*Maps to:\*\* (.+?) in `/m.exec(read(`docs/kiro-prompts/${id}.md`))?.[1];
      const umbrella = maps?.match(/\bT-\d{3}\b/g) ?? [];
      expect(umbrella.length, `${id} maps to no umbrella task`).toBeGreaterThan(0);
      for (const t of umbrella) expect(tasks).toMatch(new RegExp(`^### ${t} `, "m"));
    }
  });

  it("IMPLEMENT.md lists every packet and links its prompt", () => {
    const text = read("IMPLEMENT.md");
    for (const id of ids) {
      expect(text).toContain(id);
      expect(text).toContain(`docs/kiro-prompts/${id}.md`);
    }
  });

  it("README and GATE.md link to the index", () => {
    expect(read("README.md")).toContain("docs/GATE-TASKS.md");
    expect(read("docs/GATE.md")).toContain("GATE-TASKS.md");
  });

  it("packets contain no credential-shaped values", () => {
    const all = [
      index,
      read("IMPLEMENT.md"),
      ...ids.map((id) => read(`docs/kiro-prompts/${id}.md`)),
    ].join("\n");
    expect(all).not.toMatch(/AKIA[0-9A-Z]{16}/);
    expect(all).not.toMatch(/\b\d{12}\b/);
  });

  it("traceability statuses are the ones the status script computes, not hand typed words", () => {
    const { results } = report.computeStatuses();
    expect(results.length).toBeGreaterThan(0);
    for (const row of results) {
      expect(row.current, row.ids.join(", ")).toBe(row.status);
    }
  });
});

describe("UI review log template", () => {
  const log = read("ghost-narrator-ui/REVIEW_LOG.md");
  const audit = read("ghost-narrator-ui/UI_AUDIT_PROMPT.md");

  it("has the four label columns", () => {
    expect(log).toContain(
      "| Id | Check | Verified | Partial | Not verified | Blocked | Evidence | Defect and priority |",
    );
  });

  it("has a row for each of the 15 flows and each of the 14 AI-look checks", () => {
    expect(log.match(/^\| F-\d{2} \|/gm)).toHaveLength(15);
    const aiTable = audit.split("## AI-look audit")[1]?.split("\n## ")[0] ?? "";
    const aiRows = aiTable
      .split("\n")
      .filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith("| Check"));
    expect(aiRows).toHaveLength(14);
    expect(log.match(/^\| A-\d{2} \|/gm)!.length).toBeGreaterThanOrEqual(14);
  });

  it("is not pre-filled: every data row has empty label, evidence and defect cells", () => {
    const rows = log.split("\n").filter((l) => /^\| (F|R|I|A|SEC|W)-\d{2} \|/.test(l));
    expect(rows.length).toBeGreaterThan(60);
    for (const row of rows) {
      const cells = row
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim());
      expect(cells).toHaveLength(8);
      expect(cells.slice(2)).toEqual(["", "", "", "", "", ""]);
    }
  });
});

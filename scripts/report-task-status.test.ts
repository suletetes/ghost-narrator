import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import * as report from "./report-task-status.mjs";

const { applyStatuses, classifyRow, parseTraceability, pathExists } = report;

// The status of a traceability row comes from files and citations, never from a hand typed word.

// Built from parts so the spec gate does not read these as requirement ids.
const R = "REQ";

const TABLE = [
  "| REQ ids | Tasks | Planned code | Planned test | Status |",
  "|---|---|---|---|---|",
  `| ${R}-AAA-001, ${R}-AAA-002 | T-001 | \`src/a.ts\` | \`test/a.test.ts\` | Not started |`,
  `| ${R}-BBB-001 | T-002 | \`src/missing.ts\`, \`Cue.source\` | \`test/b.test.ts\` | Not started |`,
].join("\n");

describe("parseTraceability", () => {
  it("reads ids, tasks, paths and status, and ignores tokens that are not paths", () => {
    const { rows } = parseTraceability(TABLE);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      ids: [`${R}-AAA-001`, `${R}-AAA-002`],
      code: ["src/a.ts"],
      tests: ["test/a.test.ts"],
      status: "Not started",
    });
    expect(rows[1]?.code).toEqual(["src/missing.ts"]);
  });
});

describe("classifyRow", () => {
  const row = { ids: [`${R}-AAA-001`], code: ["src/a.ts"], tests: ["test/a.test.ts"] };

  it("is Built when every planned file exists and an id is cited", () => {
    expect(classifyRow(row, { exists: () => true, cites: () => true }).status).toBe("Built");
  });

  it("needs a path check when a planned file is missing but something exists", () => {
    const result = classifyRow(row, {
      exists: (p: string) => p === "src/a.ts",
      cites: () => false,
    });
    expect(result.status).toBe("Path check needed");
    expect(result.testsMissing).toEqual(["test/a.test.ts"]);
  });

  it("needs a path check when files exist but no file cites the id", () => {
    expect(classifyRow(row, { exists: () => true, cites: () => false }).status).toBe(
      "Path check needed",
    );
  });

  it("is Not started when nothing exists and nothing is cited", () => {
    expect(classifyRow(row, { exists: () => false, cites: () => false }).status).toBe(
      "Not started",
    );
  });
});

describe("applyStatuses", () => {
  it("rewrites only the status cell of the named rows", () => {
    const { lines, rows } = parseTraceability(TABLE);
    const out = applyStatuses(lines, [{ index: rows[0].index, status: "Built" }]).split("\n");
    expect(out[2]).toBe(
      `| ${R}-AAA-001, ${R}-AAA-002 | T-001 | \`src/a.ts\` | \`test/a.test.ts\` | Built |`,
    );
    expect(out[3]).toBe(lines[3]);
  });
});

describe("pathExists", () => {
  let root = "";
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "task-status-"));
    mkdirSync(join(root, "e2e"), { recursive: true });
    writeFileSync(join(root, "e2e", "flow.spec.ts"), "x");
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("matches a literal path and a star in the last part", () => {
    expect(pathExists(root, "e2e/flow.spec.ts")).toBe(true);
    expect(pathExists(root, "e2e/*.spec.ts")).toBe(true);
    expect(pathExists(root, "e2e/*.test.ts")).toBe(false);
    expect(pathExists(root, "nope/*.ts")).toBe(false);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXPIRING_PREFIXES } from "../src/stacks/storage-stack.ts";

// docs/SECURITY-MODEL.md "Data retention" must match the S3 lifecycle rules (Assumption A-17, D-010).

const SECURITY_MODEL = new URL("../../docs/SECURITY-MODEL.md", import.meta.url);

interface RetentionRow {
  object: string;
  /** The key the app writes under, when the row names one in backticks. */
  writtenUnder: string | null;
  /** The lifecycle rule prefix for this row, or null when no rule covers it. */
  rule: string | null;
}

const EXPECTED_HEADER = ["Object", "Written under", "Lifecycle rule", "Period", "Status"];

function retentionRows(): { text: string; rows: RetentionRow[] } {
  const text = readFileSync(SECURITY_MODEL, "utf8");
  const start = text.indexOf("## Data retention");
  const end = text.indexOf("## Review");
  if (start < 0 || end < start)
    throw new Error("docs/SECURITY-MODEL.md has no Data retention section");
  const rows: RetentionRow[] = [];
  let header: string[] | null = null;
  for (const line of text.slice(start, end).split("\n")) {
    if (!line.startsWith("|") || line.startsWith("|---")) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (header === null) {
      header = cells;
      expect(header).toEqual(EXPECTED_HEADER);
      continue;
    }
    expect(cells, `row has ${cells.length} cells: ${line}`).toHaveLength(EXPECTED_HEADER.length);
    const [object, writtenCell, ruleCell] = cells as [string, string, string, string, string];
    const writtenMatch = /`([a-z]+\/)[^`]*`/.exec(writtenCell);
    const writtenUnder = writtenMatch ? writtenMatch[0].slice(1, -1) : null;
    let rule: string | null = null;
    if (ruleCell !== "none") {
      const ruleMatch = /^`([a-z]+\/)`$/.exec(ruleCell);
      if (!ruleMatch) throw new Error(`Lifecycle rule cell must be none or a prefix: ${ruleCell}`);
      rule = ruleMatch[1] ?? null;
    }
    rows.push({ object, writtenUnder, rule });
  }
  return { text, rows };
}

const covered = (key: string) => EXPIRING_PREFIXES.some((prefix) => key.startsWith(prefix));

describe("retention table and S3 lifecycle rules (A-17, D-010)", () => {
  const { text, rows } = retentionRows();

  it("lists exactly the lifecycle rule prefixes in EXPIRING_PREFIXES", () => {
    const documented = rows.flatMap((row) => (row.rule === null ? [] : [row.rule])).sort();
    expect(documented).toEqual([...EXPIRING_PREFIXES].sort());
  });

  it("keeps every object written under a prefix with no rule out of the expiring prefixes", () => {
    for (const row of rows) {
      if (row.rule !== null || row.writtenUnder === null) continue;
      expect(covered(row.writtenUnder), `${row.object} is documented as not expired`).toBe(false);
    }
  });

  it("finds each rule-covered object under the prefix of its rule", () => {
    for (const row of rows) {
      if (row.rule === null || row.writtenUnder === null) continue;
      expect(row.writtenUnder.startsWith(row.rule), row.object).toBe(true);
    }
  });

  it("records the owner gap for source video, exports and keyframes", () => {
    expect(text).toContain("owner must confirm retention before any expiry rule is added");
  });
});

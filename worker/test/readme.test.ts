import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// worker/README.md's module table names the source files each area is built from. Every `src/`
// path in that table must exist, so the README cannot drift from the tree (W-09).

const README = new URL("../README.md", import.meta.url);
const WORKER_ROOT = new URL("../", import.meta.url);

/** Backticked `src/...` paths in the rows of the module table. */
function moduleTablePaths(): string[] {
  const lines = readFileSync(README, "utf8").split("\n");
  const header = lines.findIndex((line) => line.startsWith("| Area |"));
  if (header < 0) throw new Error("worker/README.md has no module table");
  const paths: string[] = [];
  // Skip the header and the separator row, then read rows until the table ends.
  for (const line of lines.slice(header + 2)) {
    if (!line.startsWith("|")) break;
    for (const match of line.matchAll(/`(src\/[^`]+)`/g)) {
      paths.push(match[1] as string);
    }
  }
  return paths;
}

describe("worker/README.md module table (W-09)", () => {
  it("names only src paths that exist in the worker package", () => {
    const paths = moduleTablePaths();
    expect(paths.length).toBeGreaterThan(0);
    const missing = paths.filter((path) => !existsSync(new URL(path, WORKER_ROOT)));
    expect(missing).toEqual([]);
  });
});

import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// The local run must refuse before it calls anything paid or needs a tool.

const run = (args: string[]) =>
  spawnSync(process.execPath, ["scripts/run-local-analysis.mjs", ...args], {
    cwd: new URL("..", import.meta.url),
    encoding: "utf8",
    timeout: 60_000,
  });

describe("run-local-analysis", () => {
  it("exits 2 and prints the usage when no clip is given", () => {
    const result = run([]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("--clip is required.");
  });

  it("refuses --live without --confirm-cost before it reads the environment", () => {
    const result = run(["--clip", "a.mp4", "--live"]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("--confirm-cost");
  });
});

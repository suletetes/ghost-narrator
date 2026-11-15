import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A wrong Node version must stop the TypeScript-running scripts with a clear message, not "bad option".

const root = new URL("../", import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, root), "utf8");

describe("node version guard", () => {
  it("requires Node 22 or newer in engines", () => {
    const pkg = JSON.parse(read("package.json")) as { engines?: { node?: string } };
    expect(pkg.engines?.node).toBe(">=22");
  });

  it("pins the same major version in .nvmrc", () => {
    expect(read(".nvmrc").trim()).toBe("22");
  });

  it("runs the guard before every script that uses --experimental-strip-types", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    const uses = Object.entries(pkg.scripts).filter(([, cmd]) =>
      cmd.includes("--experimental-strip-types"),
    );
    expect(uses.length).toBeGreaterThan(0);
    for (const [name, cmd] of uses) {
      expect(cmd.startsWith("node scripts/require-node-22.mjs && "), name).toBe(true);
    }
  });

  it("passes on the Node that runs the tests", () => {
    const result = spawnSync(process.execPath, ["scripts/require-node-22.mjs"], {
      cwd: new URL(".", root),
      encoding: "utf8",
    });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });
});

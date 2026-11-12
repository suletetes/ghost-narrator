import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { SOURCE, TARGET, checkTokens, expectedCopy, syncTokens } from "./sync-tokens.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let dir: string;

function put(rel: string, text: string): void {
  const full = path.join(dir, rel);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, text);
}

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "tokens-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("tokens drift check", () => {
  it("passes for the real repository", () => {
    expect(checkTokens(repoRoot)).toEqual([]);
  });

  it("passes when the copy is identical", () => {
    put(SOURCE, ":root { --gn-x: 1; }\n");
    put(TARGET, ":root { --gn-x: 1; }\n");
    expect(checkTokens(dir)).toEqual([]);
  });

  it("fails when one byte of the copy is mutated", () => {
    put(SOURCE, ":root { --gn-x: #121110; }\n");
    put(TARGET, ":root { --gn-x: #121111; }\n");
    const problems = checkTokens(dir);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("differs");
  });

  it("fails when the copy is missing", () => {
    put(SOURCE, ":root {}\n");
    expect(checkTokens(dir)[0]).toContain("missing");
  });

  it("fails when the source is missing", () => {
    put(TARGET, ":root {}\n");
    expect(checkTokens(dir)[0]).toContain(`${SOURCE} is missing`);
  });

  it("drops the Tailwind mapping from the copy", () => {
    const src =
      ":root { --gn-x: 1; }\n\n/*\n * Tailwind v4 theme mapping.\n */\n@theme inline {\n}\n";
    expect(expectedCopy(src)).toBe(":root { --gn-x: 1; }\n");
    put(SOURCE, src);
    put(TARGET, ":root { --gn-x: 1; }\n");
    expect(checkTokens(dir)).toEqual([]);
  });

  it("sync repairs a drifted copy", () => {
    put(SOURCE, ":root { --gn-x: 1; }\n");
    put(TARGET, "stale\n");
    expect(checkTokens(dir)).not.toEqual([]);
    syncTokens(dir);
    expect(readFileSync(path.join(dir, TARGET), "utf8")).toBe(":root { --gn-x: 1; }\n");
    expect(checkTokens(dir)).toEqual([]);
  });
});

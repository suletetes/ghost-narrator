import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { checkKiro, gitignoreMentionsKiro } from "./check-kiro-not-ignored.mjs";

describe("gitignoreMentionsKiro", () => {
  it("detects direct and rooted .kiro entries", () => {
    expect(gitignoreMentionsKiro(".kiro\n")).toEqual([".kiro"]);
    expect(gitignoreMentionsKiro("/.kiro/\n")).toEqual(["/.kiro/"]);
  });

  it("ignores comments, negations and unrelated entries", () => {
    expect(gitignoreMentionsKiro("# .kiro\n!.kiro\nnode_modules\n.env\n")).toEqual([]);
  });
});

describe("checkKiro", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), "kiro-"));
    execFileSync("git", ["init", "-q"], { cwd: dir });
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("fails when .kiro is missing", () => {
    expect(checkKiro(dir)).toEqual([".kiro directory is missing at the repo root"]);
  });

  it("passes when .kiro exists and is not ignored", () => {
    mkdirSync(path.join(dir, ".kiro"));
    writeFileSync(path.join(dir, ".gitignore"), "node_modules\n");
    expect(checkKiro(dir)).toEqual([]);
  });

  it("fails when .gitignore hides .kiro", () => {
    mkdirSync(path.join(dir, ".kiro"));
    writeFileSync(path.join(dir, ".gitignore"), ".kiro/\n");
    const problems = checkKiro(dir);
    expect(problems.length).toBeGreaterThanOrEqual(2);
    expect(problems.join("\n")).toContain("hides .kiro");
    expect(problems.join("\n")).toContain("git ignores .kiro");
  });
});

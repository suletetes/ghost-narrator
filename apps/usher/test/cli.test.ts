import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { collectFiles, isValidGlob, parseArgs } from "../src/cli.ts";

// REQ-USH-002, REQ-USH-004, REQ-USH-001, REQ-USH-008, REQ-USH-009. AC-USH-6, AC-USH-8, AC-USH-13.

describe("parseArgs", () => {
  it("defaults to the current directory, text output and all three extensions", () => {
    expect(parseArgs(["lint"])).toEqual({
      kind: "lint",
      options: { paths: ["."], json: false, extensions: ["html", "jsx", "tsx"], ignore: undefined },
    });
  });

  it("reads paths, --json, --ext and --ignore in any order", () => {
    const parsed = parseArgs(["lint", "a", "--json", "b", "--ext", "tsx,html", "--ignore", "**/x/**"]);
    expect(parsed).toEqual({
      kind: "lint",
      options: { paths: ["a", "b"], json: true, extensions: ["tsx", "html"], ignore: "**/x/**" },
    });
  });

  it("accepts the --flag=value form and drops duplicate extensions", () => {
    const parsed = parseArgs(["lint", "--ext=jsx,jsx", "--ignore=*.test.tsx"]);
    expect(parsed).toMatchObject({
      kind: "lint",
      options: { extensions: ["jsx"], ignore: "*.test.tsx" },
    });
  });

  it("exits with a usage error when no command is given", () => {
    expect(parseArgs([])).toEqual({ kind: "usage-error", message: "missing command" });
  });

  it("exits with a usage error for an unknown command", () => {
    expect(parseArgs(["fix"])).toMatchObject({ kind: "usage-error" });
  });

  it("returns help for --help before or after the command", () => {
    expect(parseArgs(["--help"])).toEqual({ kind: "help" });
    expect(parseArgs(["lint", "-h"])).toEqual({ kind: "help" });
  });

  it("rejects an unsupported extension and names the value (AC-USH-13)", () => {
    const parsed = parseArgs(["lint", "--ext", "vue"]);
    expect(parsed).toEqual({
      kind: "usage-error",
      message: 'unsupported extension "vue": use html, jsx or tsx',
    });
  });

  it("rejects an --ext with no value", () => {
    expect(parseArgs(["lint", "--ext"])).toEqual({
      kind: "usage-error",
      message: "--ext needs a value",
    });
  });

  it("rejects an invalid --ignore glob (AC-USH-13)", () => {
    expect(parseArgs(["lint", "--ignore", "[abc"])).toEqual({
      kind: "usage-error",
      message: 'invalid --ignore glob "[abc"',
    });
  });

  it("takes one --ignore only", () => {
    expect(parseArgs(["lint", "--ignore", "a", "--ignore", "b"])).toEqual({
      kind: "usage-error",
      message: "--ignore takes one glob",
    });
  });

  it("rejects an unknown option", () => {
    expect(parseArgs(["lint", "--fix"])).toEqual({
      kind: "usage-error",
      message: 'unknown option "--fix"',
    });
  });

  it("has no write option: --fix is an unknown option (AC-USH-8)", () => {
    expect(parseArgs(["lint", "--write"])).toMatchObject({ kind: "usage-error" });
  });
});

describe("isValidGlob", () => {
  it("accepts balanced patterns and rejects empty, unbalanced and NUL patterns", () => {
    expect(isValidGlob("**/*.{html,tsx}")).toBe(true);
    expect(isValidGlob("[a-z]*")).toBe(true);
    expect(isValidGlob("")).toBe(false);
    expect(isValidGlob("a{b")).toBe(false);
    expect(isValidGlob("a]")).toBe(false);
    expect(isValidGlob("a\0b")).toBe(false);
    expect(isValidGlob("x".repeat(257))).toBe(false);
  });
});

describe("collectFiles", () => {
  let root: string;

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "usher-cli-"));
    mkdirSync(join(root, "src", "nested"), { recursive: true });
    mkdirSync(join(root, "node_modules", "pkg"), { recursive: true });
    mkdirSync(join(root, ".git"), { recursive: true });
    mkdirSync(join(root, "dist"), { recursive: true });
    writeFileSync(join(root, "src", "page.html"), "<video></video>");
    writeFileSync(join(root, "src", "nested", "view.tsx"), "export {};");
    writeFileSync(join(root, "src", "notes.txt"), "not scanned");
    writeFileSync(join(root, "node_modules", "pkg", "vendor.html"), "<video></video>");
    writeFileSync(join(root, ".git", "config.html"), "<video></video>");
    writeFileSync(join(root, "dist", "built.html"), "<video></video>");
    symlinkSync(join(root, "src", "page.html"), join(root, "src", "link.html"));
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const all = ["html", "jsx", "tsx"] as const;

  it("walks a directory, skipping default ignored directories, symlinks and other extensions", () => {
    const result = collectFiles(["."], root, { extensions: all, ignore: undefined });
    expect(result).toEqual({
      ok: true,
      files: [join(root, "src", "nested", "view.tsx"), join(root, "src", "page.html")],
    });
  });

  it("applies --ext to the walk", () => {
    const result = collectFiles(["."], root, { extensions: ["tsx"], ignore: undefined });
    expect(result).toEqual({ ok: true, files: [join(root, "src", "nested", "view.tsx")] });
  });

  it("applies --ignore to files by relative path or file name", () => {
    const byPath = collectFiles(["."], root, { extensions: all, ignore: "src/nested/**" });
    expect(byPath).toEqual({ ok: true, files: [join(root, "src", "page.html")] });
    const byName = collectFiles(["."], root, { extensions: all, ignore: "*.html" });
    expect(byName).toEqual({ ok: true, files: [join(root, "src", "nested", "view.tsx")] });
  });

  it("reports an explicit path that does not exist (exit 2 in the CLI)", () => {
    const result = collectFiles(["missing"], root, { extensions: all, ignore: undefined });
    expect(result).toEqual({ ok: false, message: 'cannot read "missing": no such path' });
  });

  it("rejects an explicit file whose extension is not selected", () => {
    const result = collectFiles(["src/notes.txt"], root, { extensions: all, ignore: undefined });
    expect(result.ok).toBe(false);
  });

  it("lints an explicit file that has a selected extension", () => {
    const result = collectFiles(["src/page.html"], root, { extensions: all, ignore: undefined });
    expect(result).toEqual({ ok: true, files: [join(root, "src", "page.html")] });
  });
});

import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { collectFiles, isValidGlob, main, parseArgs } from "../src/cli.ts";
import { CLEAN_MESSAGE, MARKUP_ONLY_NOTE } from "../src/report.ts";

// REQ-USH-002, REQ-USH-004, REQ-USH-001, REQ-USH-008, REQ-USH-009. AC-USH-6, AC-USH-8, AC-USH-13.

/** Creating a symbolic link needs a privilege on Windows. Tests that need one skip when it is missing. */
const CAN_SYMLINK = ((): boolean => {
  const dir = mkdtempSync(join(tmpdir(), "symlink-probe-"));
  try {
    writeFileSync(join(dir, "a"), "x");
    symlinkSync(join(dir, "a"), join(dir, "b"));
    return true;
  } catch {
    return false;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
})();

const IS_WINDOWS = process.platform === "win32";

describe("parseArgs", () => {
  it("defaults to the current directory, text output and all three extensions", () => {
    expect(parseArgs(["lint"])).toEqual({
      kind: "lint",
      options: { paths: ["."], json: false, extensions: ["html", "jsx", "tsx"], ignore: undefined },
    });
  });

  it("reads paths, --json, --ext and --ignore in any order", () => {
    const parsed = parseArgs([
      "lint",
      "a",
      "--json",
      "b",
      "--ext",
      "tsx,html",
      "--ignore",
      "**/x/**",
    ]);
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
    if (CAN_SYMLINK) {
      symlinkSync(join(root, "src", "page.html"), join(root, "src", "link.html"));
    }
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

  // Pins current behavior, pending open owner item O-U7. Spec .kiro/specs/usher-cli/requirements.md
  // line 41 says Usher scans without reading outside the given paths. Owner decides the rule.
  it.skipIf(!CAN_SYMLINK)(
    "reads a symbolic link given as an explicit path, while a walk skips it",
    () => {
      const explicit = collectFiles(["src/link.html"], root, {
        extensions: all,
        ignore: undefined,
      });
      expect(explicit).toEqual({ ok: true, files: [join(root, "src", "link.html")] });
      const walked = collectFiles(["src"], root, { extensions: all, ignore: undefined });
      expect(walked.ok && walked.files).not.toContain(join(root, "src", "link.html"));
    },
  );
});

describe("main: exit codes and output (AC-USH-6, AC-USH-7, AC-USH-9)", () => {
  let root: string;
  const captured = () => {
    const out = { stdout: "", stderr: "" };
    return {
      out,
      io: {
        stdout: (text: string) => {
          out.stdout += text;
        },
        stderr: (text: string) => {
          out.stderr += text;
        },
      },
    };
  };

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "usher-main-"));
    mkdirSync(join(root, "clean"), { recursive: true });
    mkdirSync(join(root, "failing"), { recursive: true });
    writeFileSync(
      join(root, "clean", "ok.html"),
      '<video src="a.mp4"><track kind="descriptions" src="a.vtt"></video>',
    );
    writeFileSync(join(root, "failing", "page.html"), '<p>x</p>\n<video src="a.mp4"></video>');
    mkdirSync(join(root, "named"), { recursive: true });
    mkdirSync(join(root, "c1"), { recursive: true });
    if (!IS_WINDOWS) {
      writeFileSync(join(root, "named", "odd\u0007name.html"), "<video></video>");
      writeFileSync(join(root, "c1", "odd\u009bname.html"), "<video></video>");
    }
    mkdirSync(join(root, "c1-alt"), { recursive: true });
    writeFileSync(
      join(root, "c1-alt", "page.html"),
      '<video src="a.mp4" data-usher-alt="\u009b2K"></video>',
    );
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("exits 2 with usage on stderr for a usage error", () => {
    const { out, io } = captured();
    expect(main(["fix"], root, io)).toBe(2);
    expect(out.stderr).toContain("usage: usher lint");
    expect(out.stdout).toBe("");
  });

  it("exits 0 and prints help for --help", () => {
    const { out, io } = captured();
    expect(main(["--help"], root, io)).toBe(0);
    expect(out.stdout).toContain("usage: usher lint");
  });

  it("exits 2 for a path that does not exist", () => {
    const { out, io } = captured();
    expect(main(["lint", "missing"], root, io)).toBe(2);
    expect(out.stderr).toContain("no such path");
  });

  it("exits 0 and prints the clean message and the markup-only note when nothing fails", () => {
    const { out, io } = captured();
    expect(main(["lint", "clean"], root, io)).toBe(0);
    expect(out.stdout).toContain(CLEAN_MESSAGE);
    expect(out.stdout).toContain(MARKUP_ONLY_NOTE);
    expect(out.stdout).toContain("Checked 1 file(s).");
  });

  it("exits 1 and prints path, line, column, rule and hint for a failing video", () => {
    const { out, io } = captured();
    expect(main(["lint", "failing"], root, io)).toBe(1);
    expect(out.stdout).toContain(
      "failing/page.html:2:1  error  video-description-track  video has no <track",
    );
    expect(out.stdout).toContain("  hint: Add <track kind=");
    expect(out.stdout).toContain("1 video(s) without a description track");
  });

  it("prints a JSON array of findings with the documented fields for --json (AC-USH-7)", () => {
    const { out, io } = captured();
    expect(main(["lint", "failing", "--json"], root, io)).toBe(1);
    const findings = JSON.parse(out.stdout) as Record<string, unknown>[];
    expect(findings).toHaveLength(1);
    expect(Object.keys(findings[0] ?? {}).sort()).toEqual(
      ["column", "file", "hint", "line", "message", "rule", "severity"].sort(),
    );
    expect(findings[0]).toMatchObject({
      file: "failing/page.html",
      line: 2,
      column: 1,
      rule: "video-description-track",
      severity: "error",
    });
  });

  it.skipIf(IS_WINDOWS)(
    "prints control characters in a file name as escapes, so the name cannot alter the output",
    () => {
      const { out, io } = captured();
      expect(main(["lint", "named"], root, io)).toBe(1);
      expect(out.stdout).toContain("named/odd\\x07name.html:1:1  error");
      expect(out.stdout).not.toContain("\u0007");
    },
  );

  it.skipIf(IS_WINDOWS)(
    "prints a C1 control character (U+009B) in a file name as an escape",
    () => {
      const { out, io } = captured();
      expect(main(["lint", "c1"], root, io)).toBe(1);
      expect(out.stdout).toContain("c1/odd\\x9bname.html:1:1  error");
      expect(out.stdout).not.toContain("\u009b");
    },
  );

  it("prints a C1 control character in a data-usher-alt value as an escape", () => {
    const { out, io } = captured();
    expect(main(["lint", "c1-alt"], root, io)).toBe(0);
    expect(out.stdout).toContain('data-usher-alt="\\x9b2K"');
    expect(out.stdout).not.toContain("\u009b");
  });

  it.skipIf(IS_WINDOWS)(
    "keeps the real file name in the JSON file field, control character included",
    () => {
      const { out, io } = captured();
      expect(main(["lint", "named", "--json"], root, io)).toBe(1);
      const findings = JSON.parse(out.stdout) as { file: string }[];
      expect(findings[0]?.file).toBe("named/odd\u0007name.html");
    },
  );

  it("prints an empty JSON array for a clean run", () => {
    const { out, io } = captured();
    expect(main(["lint", "clean", "--json"], root, io)).toBe(0);
    expect(JSON.parse(out.stdout)).toEqual([]);
  });
});

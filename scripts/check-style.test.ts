import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { isIgnored, parseIgnore, scanRepo, scanText } from "./check-style.mjs";

const EM = "\u2014";
const EN = "\u2013";

describe("scanText", () => {
  it("passes clean prose", () => {
    expect(scanText("Short sentence. Another one, with a comma.\n", "a.md")).toEqual([]);
  });

  it("flags an em dash with its line number", () => {
    const result = scanText(`ok\nbad ${EM} line\n`, "a.md");
    expect(result).toEqual([{ file: "a.md", line: 2, message: "em dash (U+2014)" }]);
  });

  it("flags a spaced en dash but allows an en dash inside a range token", () => {
    expect(scanText(`one ${EN} two`, "a.md")).toHaveLength(1);
    expect(scanText(`pages 3${EN}5`, "a.md")).toHaveLength(0);
  });

  it("flags banned phrases as whole words only", () => {
    expect(scanText("We leverage the cache.", "a.md")).toHaveLength(1);
    expect(scanText("It is a Seamless flow.", "a.md")).toHaveLength(1);
    expect(scanText("A leveraged buyout is unrelated text.", "a.md")).toHaveLength(0);
  });
});

describe("scanText edge cases", () => {
  it("flags look-alike dashes that would dodge the em dash rule", () => {
    for (const char of ["\u2012", "\u2015", "\u2011", "\u2E3A", "\uFF0D"]) {
      expect(scanText(`a${char}b`, "a.md")).toHaveLength(1);
    }
  });

  it("flags an em dash in a CRLF file on the right line", () => {
    const result = scanText(`ok\r\nbad ${EM} line\r\nok\r\n`, "a.md");
    expect(result).toEqual([{ file: "a.md", line: 2, message: "em dash (U+2014)" }]);
  });

  it("checks inside code fences and table rows", () => {
    expect(scanText(`\`\`\`\nx ${EM} y\n\`\`\`\n`, "a.md")).toHaveLength(1);
    expect(scanText(`| a | b ${EM} c |\n|---|---|\n`, "a.md")).toHaveLength(1);
  });

  it("flags emoji and pictographs but not plain symbols in prose", () => {
    expect(scanText("done \u{1F680}", "a.md")).toHaveLength(1);
    expect(scanText("a -> b, 5 > 3, (c)", "a.md")).toHaveLength(0);
  });
});

describe("ignore rules", () => {
  it("matches exact paths, base names and directory prefixes", () => {
    const entries = parseIgnore("# comment\nkiroween.md\ndocs/quotes/\n\n");
    expect(isIgnored("kiroween.md", entries)).toBe(true);
    expect(isIgnored("sub/kiroween.md", entries)).toBe(true);
    expect(isIgnored("docs/quotes/a.md", entries)).toBe(true);
    expect(isIgnored("docs/other.md", entries)).toBe(false);
  });
});

describe("scanRepo", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), "style-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("fails a repo with an em dash file and passes once it is fixed", () => {
    mkdirSync(path.join(dir, "docs"));
    const file = path.join(dir, "docs", "note.md");
    writeFileSync(file, `Bad ${EM} sentence.\n`);
    const before = scanRepo(dir);
    expect(before).toHaveLength(1);
    expect(before[0]).toMatchObject({ file: "docs/note.md", line: 1 });

    writeFileSync(file, "Good, sentence.\n");
    expect(scanRepo(dir)).toEqual([]);
  });

  it("skips files listed in .stylecheckignore and non-text extensions", () => {
    writeFileSync(path.join(dir, "verbatim.md"), `Quoted ${EM} text\n`);
    writeFileSync(path.join(dir, "image.png"), `${EM}`);
    writeFileSync(path.join(dir, ".stylecheckignore"), "verbatim.md\n");
    expect(scanRepo(dir)).toEqual([]);
  });
});

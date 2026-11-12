import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { anchorsOf, checkLinks, findLinks, slugify } from "./check-links.mjs";

let dir: string;

function put(rel: string, text: string): void {
  const full = path.join(dir, rel);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, text);
}

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "links-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("slugify and anchors", () => {
  it("matches GitHub slugs", () => {
    expect(slugify("Hello, World: 2 things!")).toBe("hello-world-2-things");
    expect(slugify("Under_score and-dash")).toBe("under_score-and-dash");
  });

  it("numbers duplicate headings", () => {
    const a = anchorsOf("# Same\n\n## Same\n\n## Same\n");
    expect([...a].sort()).toEqual(["same", "same-1", "same-2"]);
  });

  it("ignores headings inside code fences", () => {
    const a = anchorsOf("# Real\n\n```md\n# Fake\n```\n");
    expect(a.has("real")).toBe(true);
    expect(a.has("fake")).toBe(false);
  });

  it("strips link and emphasis markup from heading text", () => {
    expect(anchorsOf("## The [claim](x.md) is **bold**\n").has("the-claim-is-bold")).toBe(true);
  });
});

describe("findLinks", () => {
  it("skips fenced and inline code", () => {
    const md = '[a](one.md)\n\n```\n[b](two.md)\n```\n\n`[c](three.md)` [d](four.md "t")\n';
    expect(findLinks(md).map((l: { target: string }) => l.target)).toEqual(["one.md", "four.md"]);
  });

  it("reads reference definitions and images", () => {
    const md = "![img](pic.png)\n\n[ref]: other.md#top\n";
    expect(findLinks(md).map((l: { target: string }) => l.target)).toEqual([
      "pic.png",
      "other.md#top",
    ]);
  });
});

describe("checkLinks", () => {
  it("passes when files and anchors exist", () => {
    put("README.md", "# Top\n\n[doc](docs/a.md#section-one) [self](#top) [dir](docs/)\n");
    put("docs/a.md", "# A\n\n## Section one\n\n[back](../README.md)\n");
    const r = checkLinks(dir);
    expect(r.errors).toEqual([]);
    expect(r.files).toBe(2);
  });

  it("fails on a missing file", () => {
    put("README.md", "[gone](nope.md)\n");
    expect(checkLinks(dir).errors[0]).toMatch(/README.md:1: missing file nope.md/);
  });

  it("fails on a missing anchor, in the same file and another", () => {
    put("README.md", "# Top\n\n[x](#nowhere) [y](a.md#absent)\n");
    put("a.md", "# A\n");
    const errors: string[] = checkLinks(dir).errors;
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/#nowhere/);
    expect(errors[1]).toMatch(/#absent in a.md/);
  });

  it("does not report links inside code fences", () => {
    put("README.md", "```md\n[gone](nope.md)\n```\n");
    expect(checkLinks(dir).errors).toEqual([]);
  });

  it("counts external links without fetching them", () => {
    put("README.md", "[w](https://example.invalid/x) [m](mailto:a@b.c)\n");
    const r = checkLinks(dir);
    expect(r.errors).toEqual([]);
    expect(r.external).toBe(1);
  });

  it("rejects links that leave the repository", () => {
    put("a/README.md", "[up](../../outside.md)\n");
    expect(checkLinks(dir).errors[0]).toMatch(/leaves the repository/);
  });

  it("skips node_modules and .agents", () => {
    put("node_modules/p/README.md", "[gone](nope.md)\n");
    put(".agents/x.md", "[gone](nope.md)\n");
    expect(checkLinks(dir).errors).toEqual([]);
  });

  it("passes on this repository", () => {
    const root = path.resolve(__dirname, "..");
    expect(checkLinks(root).errors).toEqual([]);
  });
});

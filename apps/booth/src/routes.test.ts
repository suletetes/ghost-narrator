import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTES, isKnownPath, routeToFile } from "./routes";

const APP = resolve(__dirname, "../app");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("route map", () => {
  it("has a page file for every route", () => {
    for (const r of ROUTES) {
      expect(existsSync(join(APP, routeToFile(r.path))), r.path).toBe(true);
    }
  });

  it("has no duplicate paths", () => {
    const paths = ROUTES.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("covers all 15 Stitch screens", () => {
    const covered = new Set(ROUTES.flatMap((r) => r.screens));
    for (let i = 1; i <= 15; i++) {
      expect(covered.has(`S${String(i).padStart(2, "0")}`), `S${i}`).toBe(true);
    }
  });

  it("has a page.tsx on disk for every route folder", () => {
    const pages = walk(APP)
      .filter((f) => f.endsWith("page.tsx"))
      .map((f) =>
        f
          .slice(APP.length + 1)
          .split("\\")
          .join("/"),
      );
    for (const p of pages) {
      expect(
        ROUTES.some((r) => routeToFile(r.path) === p),
        p,
      ).toBe(true);
    }
  });

  it("points every internal link in the app at a known route", () => {
    const files = [...walk(APP), ...walk(__dirname)].filter(
      (f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"),
    );
    const bad: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      for (const m of text.matchAll(/href=(?:"|\{")(\/[^"#?]*)(?:[?#][^"]*)?(?:"|"\})/g)) {
        if (!isKnownPath(m[1] as string)) bad.push(`${f.slice(APP.length)}: ${m[1]}`);
      }
      for (const m of text.matchAll(/router\.push\("(\/[^"]*)"\)/g)) {
        if (!isKnownPath(m[1] as string)) bad.push(`${f.slice(APP.length)}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

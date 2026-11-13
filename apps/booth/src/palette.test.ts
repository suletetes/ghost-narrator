import { describe, expect, it } from "vitest";
import { filterRoutes, isPaletteShortcut } from "./palette";
import { ROUTES } from "./routes";

const key = { key: "k", ctrlKey: true, metaKey: false, altKey: false, shiftKey: false };

describe("command menu", () => {
  it("lists every route for an empty query", () => {
    expect(filterRoutes("")).toHaveLength(ROUTES.length);
  });
  it("finds a route by label, path or Stitch screen id", () => {
    expect(filterRoutes("studio").map((r) => r.path)).toContain("/app/[projectId]");
    expect(filterRoutes("studio").map((r) => r.path)).not.toContain("/studio");
    expect(filterRoutes("/usher").map((r) => r.path)).toEqual(["/usher"]);
    expect(filterRoutes("s14").map((r) => r.path)).toEqual(["/usher"]);
  });
  it("requires every term to match", () => {
    expect(filterRoutes("export nonsense")).toEqual([]);
  });
  it("recognises Ctrl+K and Cmd+K only", () => {
    expect(isPaletteShortcut(key)).toBe(true);
    expect(isPaletteShortcut({ ...key, ctrlKey: false, metaKey: true })).toBe(true);
    expect(isPaletteShortcut({ ...key, key: "K" })).toBe(true);
    expect(isPaletteShortcut({ ...key, shiftKey: true })).toBe(false);
    expect(isPaletteShortcut({ ...key, ctrlKey: false })).toBe(false);
  });
});

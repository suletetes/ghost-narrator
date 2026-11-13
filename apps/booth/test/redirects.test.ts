// @vitest-environment node
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { FLAT_ROUTE_REDIRECTS } from "../src/flat-routes";
import { ROUTES } from "../src/routes";

const FLAT_PATHS = [
  "/projects",
  "/projects/new",
  "/projects/new/analysis",
  "/studio",
  "/studio/listen",
  "/studio/export",
  "/studio/audit",
  "/settings",
];

describe("flat prototype routes (D-016)", () => {
  it.each(FLAT_PATHS)("%s answers with a permanent redirect (308) to /app", (path) => {
    const rule = FLAT_ROUTE_REDIRECTS.find((r) => r.source === path);
    expect(rule, path).toBeDefined();
    expect(rule?.permanent, path).toBe(true);
    expect(rule?.destination, path).toBe("/app");
  });

  it("is wired into next.config.ts", async () => {
    const redirects = await nextConfig.redirects?.();
    expect(redirects).toEqual(FLAT_ROUTE_REDIRECTS);
  });

  it("has no flat path left in the route map", () => {
    const paths = ROUTES.map((r) => r.path);
    for (const flat of FLAT_PATHS) expect(paths, flat).not.toContain(flat);
  });
});

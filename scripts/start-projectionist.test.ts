import { describe, expect, it, vi } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { ensureBuilt } from "./start-projectionist.mjs";

// A fresh clone has no dist. The wrapper builds it once and does nothing when it exists.

describe("ensureBuilt", () => {
  it("builds once when dist is missing and reports it", () => {
    let present = false;
    const build = vi.fn(() => {
      present = true;
    });
    expect(ensureBuilt({ exists: () => present, build, dist: "x" })).toBe(true);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it("does not build when dist already exists", () => {
    const build = vi.fn();
    expect(ensureBuilt({ exists: () => true, build, dist: "x" })).toBe(false);
    expect(build).not.toHaveBeenCalled();
  });

  it("fails when the build leaves no dist behind", () => {
    expect(() => ensureBuilt({ exists: () => false, build: () => undefined, dist: "x" })).toThrow(
      /dist\/index\.js does not exist/,
    );
  });
});

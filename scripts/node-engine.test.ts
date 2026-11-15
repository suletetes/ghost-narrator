import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A wrong Node version must stop the install with a clear message, not fail later with a bad option.

const root = new URL("../", import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, root), "utf8");

describe("node version guard", () => {
  it("turns on engine-strict so npm refuses an unsupported Node", () => {
    expect(read(".npmrc")).toMatch(/^engine-strict=true$/m);
  });

  it("requires Node 22 or newer in engines", () => {
    const pkg = JSON.parse(read("package.json")) as { engines?: { node?: string } };
    expect(pkg.engines?.node).toBe(">=22");
  });

  it("pins the same major version in .nvmrc", () => {
    expect(read(".nvmrc").trim()).toBe("22");
  });
});

import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveCatalogId } from "../src/catalog";
import { resolveInside } from "../src/sandbox";
import { resolveTarget } from "../src/target";

// REQ-MCP-002, REQ-SEC-009, REQ-MCP-007, REQ-MCP-008. AC-MCP-10, AC-MCP-14.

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

describe("path sandbox (AC-MCP-10)", () => {
  let root: string;
  let workdir: string;
  let outside: string;

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "pm-sandbox-"));
    workdir = join(root, "work");
    outside = join(root, "outside");
    mkdirSync(join(workdir, "clips"), { recursive: true });
    mkdirSync(outside, { recursive: true });
    writeFileSync(join(workdir, "clips", "a.mp4"), "x");
    writeFileSync(join(outside, "secret.mp4"), "x");
    mkdirSync(join(workdir, "sub"), { recursive: true });
    if (CAN_SYMLINK) {
      symlinkSync(join(outside, "secret.mp4"), join(workdir, "sub", "escape.mp4"));
      symlinkSync(join(workdir, "clips", "a.mp4"), join(workdir, "inside-link.mp4"));
    }
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("accepts a relative path inside the working directory and returns its real path", async () => {
    const result = await resolveInside(workdir, "clips/a.mp4");
    expect(result).toEqual({ ok: true, value: join(workdir, "clips", "a.mp4") });
  });

  it("accepts an absolute path that is inside the working directory", async () => {
    const result = await resolveInside(workdir, join(workdir, "clips", "a.mp4"));
    expect(result.ok).toBe(true);
  });

  it("pins a validated file into a private scratch directory (BUG-038)", async () => {
    const scratch = mkdtempSync(join(root, "scratch-"));
    try {
      writeFileSync(join(workdir, "clips", "seed.mp4"), "pinned-content");
      const result = await resolveInside(workdir, "clips/seed.mp4", scratch);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.startsWith(scratch)).toBe(true);
      expect(readFileSync(result.value, "utf8")).toBe("pinned-content");
      // The original can be replaced by a symlink afterwards without changing what ffmpeg reads.
      rmSync(join(workdir, "clips", "seed.mp4"));
      if (CAN_SYMLINK) symlinkSync(join(outside, "secret.mp4"), join(workdir, "clips", "seed.mp4"));
      expect(readFileSync(result.value, "utf8")).toBe("pinned-content");
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });

  it("rejects an absolute path outside the working directory without reading it", async () => {
    const result = await resolveInside(workdir, join(outside, "secret.mp4"));
    expect(result).toEqual({
      ok: false,
      error: { code: "E_VALIDATION", message: "The path is outside the working directory." },
    });
  });

  it("rejects a missing outside path as outside, not as not found, so nothing is probed", async () => {
    const result = await resolveInside(workdir, "../missing.mp4");
    expect(result.ok ? "" : result.error.code).toBe("E_VALIDATION");
  });

  it("rejects a dot-dot path that climbs out of the working directory", async () => {
    const result = await resolveInside(workdir, "clips/../../outside/secret.mp4");
    expect(result.ok ? "" : result.error.code).toBe("E_VALIDATION");
  });

  it.skipIf(!CAN_SYMLINK)(
    "rejects a symbolic link inside the working directory that points outside it",
    async () => {
      const result = await resolveInside(workdir, "sub/escape.mp4");
      expect(result.ok ? "" : result.error.code).toBe("E_VALIDATION");
    },
  );

  it.skipIf(!CAN_SYMLINK)(
    "accepts a symbolic link that stays inside the working directory",
    async () => {
      const result = await resolveInside(workdir, "inside-link.mp4");
      expect(result).toEqual({ ok: true, value: join(workdir, "clips", "a.mp4") });
    },
  );

  it("returns E_NOT_FOUND for a missing file inside the working directory", async () => {
    const result = await resolveInside(workdir, "clips/none.mp4");
    expect(result.ok ? "" : result.error.code).toBe("E_NOT_FOUND");
  });

  it("returns E_VALIDATION for a directory", async () => {
    const result = await resolveInside(workdir, "clips");
    expect(result.ok ? "" : result.error.code).toBe("E_VALIDATION");
  });

  it("treats the working directory itself as inside, so a directory is refused as not a file", async () => {
    const result = await resolveInside(workdir, ".");
    expect(result).toEqual({
      ok: false,
      error: { code: "E_VALIDATION", message: "The path is not a file." },
    });
  });

  it("rejects a path with a NUL byte", async () => {
    const result = await resolveInside(workdir, "clips/a\0.mp4");
    expect(result.ok ? "" : result.error.code).toBe("E_VALIDATION");
  });

  it("never repeats the input path in an error message", async () => {
    const result = await resolveInside(workdir, join(outside, "secret.mp4"));
    expect(result.ok ? "" : result.error.message).not.toContain(outside);
  });

  it("maps the tool target to the same sandbox check", async () => {
    const result = await resolveTarget(workdir, { path: "../outside/secret.mp4" });
    expect(result.ok ? "" : result.error.code).toBe("E_VALIDATION");
  });
});

describe("catalog ids (AC-MCP-14)", () => {
  let root: string;
  let workdir: string;

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "pm-catalog-"));
    workdir = join(root, "work");
    mkdirSync(join(workdir, "published", "clips"), { recursive: true });
    writeFileSync(join(workdir, "published", "clips", "demo.mp4"), "x");
    writeFileSync(join(root, "elsewhere.mp4"), "x");
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("returns E_NOT_FOUND for every id while published/CATALOG.json does not exist", async () => {
    const result = await resolveCatalogId(workdir, "demo-clip");
    expect(result).toEqual({
      ok: false,
      error: { code: "E_NOT_FOUND", message: "The catalog id was not found." },
    });
  });

  it("maps a known id to a file under published/ once the catalog exists", async () => {
    writeFileSync(
      join(workdir, "published", "CATALOG.json"),
      JSON.stringify({ "demo-clip": "clips/demo.mp4" }),
    );
    const result = await resolveCatalogId(workdir, "demo-clip");
    expect(result).toEqual({ ok: true, value: join(workdir, "published", "clips", "demo.mp4") });
  });

  it("returns E_NOT_FOUND for an id the catalog does not list", async () => {
    const result = await resolveCatalogId(workdir, "other-clip");
    expect(result.ok ? "" : result.error.code).toBe("E_NOT_FOUND");
  });

  it("rejects a catalog entry that points outside published/", async () => {
    writeFileSync(
      join(workdir, "published", "CATALOG.json"),
      JSON.stringify({ "bad-clip": "../../elsewhere.mp4" }),
    );
    const result = await resolveCatalogId(workdir, "bad-clip");
    expect(result.ok ? "" : result.error.code).toBe("E_VALIDATION");
  });

  it("returns E_NOT_FOUND when the catalog is not valid JSON of the expected shape", async () => {
    writeFileSync(join(workdir, "published", "CATALOG.json"), "[1, 2]");
    const result = await resolveCatalogId(workdir, "demo-clip");
    expect(result.ok ? "" : result.error.code).toBe("E_NOT_FOUND");
  });

  it("rejects a catalog id with a trailing newline (BUG-046)", async () => {
    writeFileSync(
      join(workdir, "published", "CATALOG.json"),
      JSON.stringify({ "demo-clip": "clips/demo.mp4" }),
    );
    const result = await resolveCatalogId(workdir, "demo-clip\n");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("E_NOT_FOUND");
  });

  it("returns E_NOT_FOUND for an inherited object key such as constructor", async () => {
    writeFileSync(
      join(workdir, "published", "CATALOG.json"),
      JSON.stringify({ "demo-clip": "clips/demo.mp4" }),
    );
    const result = await resolveCatalogId(workdir, "constructor");
    expect(result).toEqual({
      ok: false,
      error: { code: "E_NOT_FOUND", message: "The catalog id was not found." },
    });
  });
});

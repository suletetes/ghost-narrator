import { readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { err, type Result } from "@ghost-narrator/core";
import { isInside, resolveInside } from "./sandbox";
import { CATALOG_ID_PATTERN } from "./schemas";

/** Directory of published clips, relative to the working directory (REQ-MCP-007). */
export const PUBLISHED_DIR = "published";

/** Catalog file inside the published directory. T-026 creates it. Until then no id resolves. */
export const CATALOG_FILE = "CATALOG.json";

/**
 * The catalog is a JSON object that maps each catalog id to a file path under `published/`. The
 * owner's T-026 work fixes this format. Any other shape is treated as an empty catalog.
 */
const catalogSchema = z.record(z.string().regex(new RegExp(CATALOG_ID_PATTERN)), z.string().min(1));

/** The same absolute-end check used for catalog keys, applied to the requested id (BUG-046). */
const catalogIdPattern = new RegExp(CATALOG_ID_PATTERN);

/**
 * Maps a catalog id to a real file under `published/` (AC-MCP-14). When the catalog file is
 * missing, unreadable or does not contain the id, the result is `E_NOT_FOUND` and nothing is read
 * from the clip directory.
 */
export async function resolveCatalogId(
  workdir: string,
  catalogId: string,
  scratchDir?: string | undefined,
): Promise<Result<string>> {
  const notFound = err("E_NOT_FOUND", "The catalog id was not found.");
  // Reject a trailing newline (or any other character) explicitly: the schema check below uses
  // the same absolute-end pattern for catalog keys (BUG-046).
  if (!catalogIdPattern.test(catalogId)) return notFound;

  // Follow both symlinks and check containment BEFORE reading the catalog file. Reading first let a
  // `published/` link to an outside directory hand us attacker-controlled JSON (audit #8).
  let publishedRoot: string;
  let workdirRoot: string;
  try {
    [publishedRoot, workdirRoot] = await Promise.all([
      realpath(join(workdir, PUBLISHED_DIR)),
      realpath(workdir),
    ]);
  } catch {
    return notFound;
  }
  if (!isInside(workdirRoot, publishedRoot)) {
    return err("E_VALIDATION", "The catalog is outside the working directory.");
  }

  // Re-check the roots immediately before reading and resolving the entry. This narrows the window
  // in which `published/` could be swapped for an out-of-sandbox symlink (BUG-038).
  let currentPublished: string;
  let currentWorkdir: string;
  try {
    [currentPublished, currentWorkdir] = await Promise.all([
      realpath(join(workdir, PUBLISHED_DIR)),
      realpath(workdir),
    ]);
  } catch {
    return notFound;
  }
  if (!isInside(currentWorkdir, currentPublished)) {
    return err("E_VALIDATION", "The catalog is outside the working directory.");
  }

  // Resolve the catalog file itself through realpath too, so a symlink at CATALOG.json cannot make
  // us read a file outside the (already validated) published directory (audit #8).
  let catalogPath: string;
  try {
    catalogPath = await realpath(join(currentPublished, CATALOG_FILE));
  } catch {
    return notFound;
  }
  if (!isInside(currentPublished, catalogPath)) return notFound;

  let raw: string;
  try {
    raw = await readFile(catalogPath, "utf8");
  } catch {
    return notFound;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return notFound;
  }
  const catalog = catalogSchema.safeParse(parsed);
  if (!catalog.success || !Object.hasOwn(catalog.data, catalogId)) return notFound;
  const relative = catalog.data[catalogId];
  if (relative === undefined) return notFound;

  return resolveInside(currentPublished, relative, scratchDir);
}

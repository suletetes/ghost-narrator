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

/**
 * Maps a catalog id to a real file under `published/` (AC-MCP-14). When the catalog file is
 * missing, unreadable or does not contain the id, the result is `E_NOT_FOUND` and nothing is read
 * from the clip directory.
 */
export async function resolveCatalogId(
  workdir: string,
  catalogId: string,
): Promise<Result<string>> {
  const notFound = err("E_NOT_FOUND", "The catalog id was not found.");
  let raw: string;
  try {
    raw = await readFile(join(workdir, PUBLISHED_DIR, CATALOG_FILE), "utf8");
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

  let publishedRoot: string;
  let workdirRoot: string;
  try {
    // Follow both symlinks: a `published/` link that points outside the working directory must not
    // become a wider sandbox root for a catalogId call (F22).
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
  return resolveInside(publishedRoot, relative);
}

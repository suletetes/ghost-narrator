import { realpath, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { err, ok, type Result } from "@ghost-narrator/core";

/** True when `candidate` is `root` or a path below it. Both must be absolute and normalised. */
export function isInside(root: string, candidate: string): boolean {
  const prefix = root.endsWith(sep) ? root : root + sep;
  return candidate === root || candidate.startsWith(prefix);
}

/**
 * Resolves an input path to a real file inside `root` (REQ-MCP-002, REQ-SEC-009, AC-MCP-10).
 * The path is first checked as text, so an outside path reads nothing. Then `realpath` follows any
 * symbolic link, and the real path is checked again. The messages never repeat the path.
 */
export async function resolveInside(root: string, input: string): Promise<Result<string>> {
  if (input.includes("\0")) return err("E_VALIDATION", "The path is not valid.");
  const lexical = resolve(root, input);
  if (!isInside(root, lexical)) {
    return err("E_VALIDATION", "The path is outside the working directory.");
  }
  let real: string;
  try {
    real = await realpath(lexical);
  } catch {
    return err("E_NOT_FOUND", "The file was not found.");
  }
  if (!isInside(root, real)) {
    return err("E_VALIDATION", "The path is outside the working directory.");
  }
  let info;
  try {
    info = await stat(real);
  } catch {
    return err("E_NOT_FOUND", "The file was not found.");
  }
  if (!info.isFile()) return err("E_VALIDATION", "The path is not a file.");
  return ok(real);
}

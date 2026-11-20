import type { Result } from "@ghost-narrator/core";
import { resolveCatalogId } from "./catalog";
import { resolveInside } from "./sandbox";

/** The `path` or `catalogId` a tool input names. The schema guarantees exactly one is set. */
export interface Target {
  path?: string | undefined;
  catalogId?: string | undefined;
}

/** Resolves a tool target to a real file inside the working directory. */
export async function resolveTarget(
  workdir: string,
  target: Target,
  scratchDir?: string | undefined,
): Promise<Result<string>> {
  if (target.catalogId !== undefined)
    return resolveCatalogId(workdir, target.catalogId, scratchDir);
  return resolveInside(workdir, target.path ?? "", scratchDir);
}

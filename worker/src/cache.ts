import { createHash } from "node:crypto";
import { z } from "zod";
import { assertObjectKey, type ObjectStore } from "./store";

/** SHA-256 hex of the image bytes. Frames with the same bytes share a cache entry. */
export function imageHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** A cached model answer. A shot draft also keeps its confidence. A title read stores only its text. */
export interface CachedDescription {
  text: string;
  confidence?: number | undefined;
}

/**
 * Model answers keyed by image hash and a scope (REQ-DRF-004, REQ-DRF-011). The scope holds the
 * task and the model id, so a new model or a different task never reuses an old answer. The project
 * id is part of the key, so deleting a project removes its entries with the rest of its objects.
 */
export interface DescriptionCache {
  get(projectId: string, imageHash: string, scope: string): Promise<CachedDescription | null>;
  put(projectId: string, imageHash: string, scope: string, entry: CachedDescription): Promise<void>;
}

const entrySchema = z.object({
  text: z.string().max(500),
  confidence: z.number().min(0).max(1).optional(),
});

function entryKey(projectId: string, imageHash: string, scope: string): string {
  const digest = createHash("sha256").update(`${scope}|${imageHash}`).digest("hex");
  const key = `cache/${projectId}/descriptions/${digest}.json`;
  assertObjectKey(key);
  return key;
}

/** Cache kept in the object store. A missing or unreadable entry is a miss, never an error. */
export function objectDescriptionCache(store: ObjectStore): DescriptionCache {
  return {
    async get(projectId, hash, scope) {
      const bytes = await store.getBytes(entryKey(projectId, hash, scope));
      if (bytes === null) return null;
      let raw: unknown;
      try {
        raw = JSON.parse(new TextDecoder().decode(bytes));
      } catch {
        return null;
      }
      const parsed = entrySchema.safeParse(raw);
      return parsed.success ? parsed.data : null;
    },
    async put(projectId, hash, scope, entry) {
      // Validate before storing: a bad entry (blank text, out-of-range confidence) must never
      // pollute the cache with a value that `get` would then treat as a miss (audit finding 11).
      const parsed = entrySchema.parse(entry);
      const body = new TextEncoder().encode(JSON.stringify(parsed));
      await store.putBytes(entryKey(projectId, hash, scope), body, "application/json");
    },
  };
}

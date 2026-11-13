import { createHash } from "node:crypto";
import { z } from "zod";
import { assertObjectKey, type ObjectStore } from "./store";

/** SHA-256 hex of the image bytes. Frames with the same bytes share a cache entry. */
export function imageHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Frame descriptions keyed by image hash and model id (REQ-DRF-004, REQ-DRF-011). The model id is
 * part of the key, so a new model never reuses an old answer. The project id is part of the key,
 * so deleting a project removes its entries with the rest of its objects.
 */
export interface DescriptionCache {
  get(projectId: string, imageHash: string, modelId: string): Promise<string | null>;
  put(projectId: string, imageHash: string, modelId: string, text: string): Promise<void>;
}

const entrySchema = z.object({ text: z.string().max(500) });

function entryKey(projectId: string, imageHash: string, modelId: string): string {
  const digest = createHash("sha256").update(`${modelId}|${imageHash}`).digest("hex");
  const key = `cache/${projectId}/descriptions/${digest}.json`;
  assertObjectKey(key);
  return key;
}

/** Cache kept in the object store. A missing or unreadable entry is a miss, never an error. */
export function objectDescriptionCache(store: ObjectStore): DescriptionCache {
  return {
    async get(projectId, hash, modelId) {
      const bytes = await store.getBytes(entryKey(projectId, hash, modelId));
      if (bytes === null) return null;
      let raw: unknown;
      try {
        raw = JSON.parse(new TextDecoder().decode(bytes));
      } catch {
        return null;
      }
      const parsed = entrySchema.safeParse(raw);
      return parsed.success ? parsed.data.text : null;
    },
    async put(projectId, hash, modelId, text) {
      const body = new TextEncoder().encode(JSON.stringify({ text }));
      await store.putBytes(entryKey(projectId, hash, modelId), body, "application/json");
    },
  };
}

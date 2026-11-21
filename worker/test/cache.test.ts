import { describe, expect, it } from "vitest";
import { imageHash, objectDescriptionCache } from "../src/cache";
import { memoryStore } from "./support/memory";

// REQ-DRF-004, REQ-DRF-011: model answers keyed by image hash and scope (task and model id).

describe("objectDescriptionCache", () => {
  it("returns the stored entry for the same project, image hash and scope", async () => {
    const cache = objectDescriptionCache(memoryStore().store);
    await cache.put("p1", "abc", "model-a", { text: "A door." });
    expect(await cache.get("p1", "abc", "model-a")).toEqual({ text: "A door." });
  });

  it("keeps the confidence of a shot draft", async () => {
    const cache = objectDescriptionCache(memoryStore().store);
    await cache.put("p1", "abc", "draft|v1|model-a", { text: "A door.", confidence: 0.75 });
    expect(await cache.get("p1", "abc", "draft|v1|model-a")).toEqual({
      text: "A door.",
      confidence: 0.75,
    });
  });

  it("misses for another project, another image or another scope", async () => {
    const cache = objectDescriptionCache(memoryStore().store);
    await cache.put("p1", "abc", "model-a", { text: "A door." });
    expect(await cache.get("p2", "abc", "model-a")).toBeNull();
    expect(await cache.get("p1", "abd", "model-a")).toBeNull();
    expect(await cache.get("p1", "abc", "model-b")).toBeNull();
  });

  it("treats an unreadable entry as a miss, not an error", async () => {
    const store = memoryStore();
    const cache = objectDescriptionCache(store.store);
    await cache.put("p1", "abc", "model-a", { text: "A door." });
    for (const key of store.objects.keys()) {
      store.objects.set(key, new TextEncoder().encode("{not json"));
    }
    expect(await cache.get("p1", "abc", "model-a")).toBeNull();
  });

  it("stores the entry under a key that holds no scope text, only a digest", async () => {
    const store = memoryStore();
    const cache = objectDescriptionCache(store.store);
    await cache.put("p1", "abc", "vendor.model:v1", { text: "A door." });
    const keys = [...store.objects.keys()];
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^cache\/p1\/descriptions\/[0-9a-f]{64}\.json$/);
  });

  it("refuses an entry that does not match the cache schema, and stores nothing", async () => {
    const store = memoryStore();
    const cache = objectDescriptionCache(store.store);
    const bad = { text: "", confidence: 2 } as unknown as { text: string; confidence?: number };
    await expect(cache.put("p1", "abc", "model-a", bad)).rejects.toThrow();
    expect(store.objects.size).toBe(0);
  });
});

describe("imageHash", () => {
  it("is the SHA-256 hex of the bytes", () => {
    expect(imageHash(new Uint8Array([1, 2, 3]))).toMatch(/^[0-9a-f]{64}$/);
    expect(imageHash(new Uint8Array([1, 2, 3]))).toBe(imageHash(new Uint8Array([1, 2, 3])));
    expect(imageHash(new Uint8Array([1, 2, 3]))).not.toBe(imageHash(new Uint8Array([1, 2, 4])));
  });
});

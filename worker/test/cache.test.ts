import { describe, expect, it } from "vitest";
import { imageHash, objectDescriptionCache } from "../src/cache";
import { memoryStore } from "./support/memory";

// REQ-DRF-004, REQ-DRF-011: frame descriptions keyed by image hash and model id.

describe("objectDescriptionCache", () => {
  it("returns the stored text for the same project, image hash and model id", async () => {
    const cache = objectDescriptionCache(memoryStore().store);
    await cache.put("p1", "abc", "model-a", "A door.");
    expect(await cache.get("p1", "abc", "model-a")).toBe("A door.");
  });

  it("misses for another project, another image or another model", async () => {
    const cache = objectDescriptionCache(memoryStore().store);
    await cache.put("p1", "abc", "model-a", "A door.");
    expect(await cache.get("p2", "abc", "model-a")).toBeNull();
    expect(await cache.get("p1", "abd", "model-a")).toBeNull();
    expect(await cache.get("p1", "abc", "model-b")).toBeNull();
  });

  it("treats an unreadable entry as a miss, not an error", async () => {
    const store = memoryStore();
    const cache = objectDescriptionCache(store.store);
    await cache.put("p1", "abc", "model-a", "A door.");
    for (const key of store.objects.keys()) {
      store.objects.set(key, new TextEncoder().encode("{not json"));
    }
    expect(await cache.get("p1", "abc", "model-a")).toBeNull();
  });

  it("stores the entry under a key that holds no model id text, only a digest", async () => {
    const store = memoryStore();
    const cache = objectDescriptionCache(store.store);
    await cache.put("p1", "abc", "vendor.model:v1", "A door.");
    const keys = [...store.objects.keys()];
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^cache\/p1\/descriptions\/[0-9a-f]{64}\.json$/);
  });
});

describe("imageHash", () => {
  it("is the SHA-256 hex of the bytes", () => {
    expect(imageHash(new Uint8Array([1, 2, 3]))).toMatch(/^[0-9a-f]{64}$/);
    expect(imageHash(new Uint8Array([1, 2, 3]))).toBe(imageHash(new Uint8Array([1, 2, 3])));
    expect(imageHash(new Uint8Array([1, 2, 3]))).not.toBe(imageHash(new Uint8Array([1, 2, 4])));
  });
});

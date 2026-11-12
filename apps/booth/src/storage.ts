export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

/** Every key this app writes starts with this prefix, so clearing never touches other sites' data. */
export const KEY_PREFIX = "gn:";

/** In-memory store for tests, private browsing and blocked storage. */
export function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
}

/** The browser store when it works, a memory store when storage is blocked or missing. */
export function browserStore(): KeyValueStore {
  try {
    if (typeof localStorage !== "undefined") {
      const probe = `${KEY_PREFIX}probe`;
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    // fall through to memory
  }
  return memoryStore();
}

/** Remove every key written by this app. Returns how many were removed. */
export function clearAppData(store: KeyValueStore): number {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k?.startsWith(KEY_PREFIX)) keys.push(k);
  }
  keys.forEach((k) => store.removeItem(k));
  return keys.length;
}

import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  loadSettings,
  parseSettings,
  saveSettings,
} from "./settings";
import { KEY_PREFIX, clearAppData, memoryStore } from "./storage";

describe("settings", () => {
  it("returns defaults for missing, broken or wrong-shaped data", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{nope")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("42")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("null")).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid fields and defaults invalid ones", () => {
    const s = parseSettings(
      JSON.stringify({
        theme: "light",
        voice: "Nobody",
        reducedMotion: "yes",
        speakingRate: "1.1",
      }),
    );
    expect(s.theme).toBe("light");
    expect(s.voice).toBe(DEFAULT_SETTINGS.voice);
    expect(s.reducedMotion).toBe(false);
    expect(s.speakingRate).toBe("1.1");
  });

  it("persists across a reload (new load from the same store)", () => {
    const store = memoryStore();
    const next = { ...DEFAULT_SETTINGS, theme: "light" as const, singleKeyShortcuts: false };
    expect(saveSettings(store, next)).toBe(true);
    expect(loadSettings(store)).toEqual(next);
  });

  it("reports a refused write", () => {
    const store = memoryStore();
    store.setItem = () => {
      throw new Error("quota");
    };
    expect(saveSettings(store, DEFAULT_SETTINGS)).toBe(false);
  });

  it("clears only keys this app wrote", () => {
    const store = memoryStore();
    saveSettings(store, DEFAULT_SETTINGS);
    store.setItem(`${KEY_PREFIX}session:studio`, "{}");
    store.setItem("other-site", "keep");
    expect(clearAppData(store)).toBe(2);
    expect(store.getItem(SETTINGS_KEY)).toBeNull();
    expect(store.getItem("other-site")).toBe("keep");
  });
});

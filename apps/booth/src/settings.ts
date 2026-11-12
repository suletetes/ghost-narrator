import { KEY_PREFIX } from "./storage";
import type { KeyValueStore } from "./storage";

export const SETTINGS_KEY = `${KEY_PREFIX}settings`;

export type Theme = "dark" | "light";

export interface Settings {
  theme: Theme;
  singleKeyShortcuts: boolean;
  reducedMotion: boolean;
  voice: string;
  speakingRate: string;
}

export const VOICES = [
  { id: "Joanna-Neural", label: "Joanna (Neural, US English)" },
  { id: "Matthew-Neural", label: "Matthew (Neural, US English)" },
  { id: "Amy-Neural", label: "Amy (Neural, British English)" },
] as const;

export const RATES = [
  { id: "0.9", label: "0.9x (Deliberate)" },
  { id: "1.0", label: "1.0x (Standard)" },
  { id: "1.1", label: "1.1x (Brisk)" },
] as const;

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  singleKeyShortcuts: true,
  reducedMotion: false,
  voice: "Joanna-Neural",
  speakingRate: "1.0",
};

/** Parse stored text. Any field that is missing or invalid falls back to its default. */
export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  if (typeof data !== "object" || data === null) return { ...DEFAULT_SETTINGS };
  const d = data as Record<string, unknown>;
  const d0 = DEFAULT_SETTINGS;
  return {
    theme: d.theme === "light" || d.theme === "dark" ? d.theme : d0.theme,
    singleKeyShortcuts:
      typeof d.singleKeyShortcuts === "boolean" ? d.singleKeyShortcuts : d0.singleKeyShortcuts,
    reducedMotion: typeof d.reducedMotion === "boolean" ? d.reducedMotion : d0.reducedMotion,
    voice: VOICES.some((v) => v.id === d.voice) ? (d.voice as string) : d0.voice,
    speakingRate: RATES.some((r) => r.id === d.speakingRate)
      ? (d.speakingRate as string)
      : d0.speakingRate,
  };
}

export function loadSettings(store: KeyValueStore): Settings {
  return parseSettings(store.getItem(SETTINGS_KEY));
}

/** Returns false when the store refuses the write (quota or blocked storage). */
export function saveSettings(store: KeyValueStore, settings: Settings): boolean {
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

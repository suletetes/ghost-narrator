/**
 * Display settings for the prototype screens. Voice and speaking rate live on the project record on
 * the server (PATCH /api/projects/[id]), not in the browser. Nothing here is saved in the browser.
 */
export type Theme = "dark" | "light";

export interface Settings {
  theme: Theme;
  singleKeyShortcuts: boolean;
  reducedMotion: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  singleKeyShortcuts: true,
  reducedMotion: false,
};

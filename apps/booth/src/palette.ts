import { ROUTES } from "./routes";
import type { BoothRoute } from "./routes";

/** Case-insensitive match on label, hint, path and Stitch screen id. Empty query returns all. */
export function filterRoutes(query: string, routes: BoothRoute[] = ROUTES): BoothRoute[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return routes;
  return routes.filter((r) => {
    const hay = `${r.label} ${r.hint} ${r.path} ${r.screens.join(" ")}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

export interface PaletteKey {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/** Ctrl+K or Cmd+K, nothing else held. */
export function isPaletteShortcut(e: PaletteKey): boolean {
  return e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
}

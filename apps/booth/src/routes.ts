/** Every Booth route, with the Stitch screen it implements. Tests keep this list and the app folder in step. */
export interface BoothRoute {
  path: string;
  label: string;
  /** Stitch screen ids this route implements, for example "S05". */
  screens: string[];
  /** Shown in the primary nav. */
  nav?: boolean;
  /** Short line shown in the command menu. */
  hint: string;
}

export const ROUTES: BoothRoute[] = [
  { path: "/", label: "Home", screens: ["S01"], nav: true, hint: "Landing page" },
  { path: "/demo", label: "Demo", screens: ["S05"], nav: true, hint: "Review the fixture sample" },
  {
    path: "/app",
    label: "Projects",
    screens: ["S02"],
    hint: "Upload a clip and open your projects",
  },
  {
    path: "/projects",
    label: "Projects",
    screens: ["S02"],
    nav: true,
    hint: "Project library (fixture)",
  },
  {
    path: "/projects/new",
    label: "New project",
    screens: ["S03"],
    hint: "Name a clip and choose a file",
  },
  {
    path: "/projects/new/analysis",
    label: "Analysis in progress",
    screens: ["S04"],
    hint: "The seven analysis stages",
  },
  {
    path: "/studio",
    label: "Studio",
    screens: ["S05", "S06", "S07", "S15"],
    hint: "Review, edit, reject and approve cues",
  },
  {
    path: "/studio/listen",
    label: "Listen mode",
    screens: ["S08"],
    hint: "Hear the described track",
  },
  { path: "/studio/export", label: "Export", screens: ["S09"], hint: "Download WebVTT or JSON" },
  { path: "/studio/audit", label: "Audit log", screens: ["S10"], hint: "Every decision, in order" },
  {
    path: "/settings",
    label: "Settings",
    screens: ["S11"],
    nav: true,
    hint: "Saved on this device",
  },
  {
    path: "/states",
    label: "System states",
    screens: ["S12"],
    hint: "Loading, empty, error, offline",
  },
  {
    path: "/about",
    label: "About",
    screens: ["S13"],
    nav: true,
    hint: "What exists and what is Planned",
  },
  {
    path: "/usher",
    label: "Usher output",
    screens: ["S14"],
    hint: "Terminal output format (Planned)",
  },
];

/** Paths that exist as app files but are not in the table above (error boundaries and similar). */
export function isKnownPath(path: string): boolean {
  const clean = path.split(/[?#]/)[0] ?? path;
  return ROUTES.some((r) => r.path === clean);
}

/** The app folder file that renders a route. */
export function routeToFile(path: string): string {
  return path === "/" ? "page.tsx" : `${path.slice(1)}/page.tsx`;
}

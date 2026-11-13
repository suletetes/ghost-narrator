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
    screens: ["S02", "S03"],
    nav: true,
    hint: "Upload a clip and open your projects",
  },
  {
    path: "/app/[projectId]",
    label: "Studio",
    screens: ["S04", "S05", "S06", "S07", "S08", "S11", "S15"],
    hint: "Review, edit, reject and approve cues",
  },
  {
    path: "/app/[projectId]/export",
    label: "Export",
    screens: ["S09"],
    hint: "Download WebVTT, the sidecar and the audio mix",
  },
  {
    path: "/app/[projectId]/audit",
    label: "Audit log",
    screens: ["S10"],
    hint: "Every decision, in order",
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

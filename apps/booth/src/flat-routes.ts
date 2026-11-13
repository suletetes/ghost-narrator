/**
 * Prototype routes that BS-T16 moved under `/app` (decision D-016). Each one answers with a
 * permanent redirect (308). Flat studio pages need a project id, so they go to the project list,
 * where the user chooses a project.
 */
export const FLAT_ROUTE_REDIRECTS: Array<{
  source: string;
  destination: string;
  permanent: boolean;
}> = [
  { source: "/projects", destination: "/app", permanent: true },
  { source: "/projects/new", destination: "/app", permanent: true },
  { source: "/projects/new/analysis", destination: "/app", permanent: true },
  { source: "/studio", destination: "/app", permanent: true },
  { source: "/studio/listen", destination: "/app", permanent: true },
  { source: "/studio/export", destination: "/app", permanent: true },
  { source: "/studio/audit", destination: "/app", permanent: true },
  { source: "/settings", destination: "/app", permanent: true },
];

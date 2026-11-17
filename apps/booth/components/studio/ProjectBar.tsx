import type { ReactNode } from "react";

export type ProjectTab = "studio" | "export" | "audit";

const TABS: Array<{ id: ProjectTab; label: string; path: string }> = [
  { id: "studio", label: "Studio", path: "" },
  { id: "export", label: "Export", path: "/export" },
  { id: "audit", label: "Audit log", path: "/audit" },
];

/**
 * Breadcrumb and project tabs (S05 top bar), shared by the studio, export and audit pages. The
 * project title is the page heading when it is known.
 */
export function ProjectBar({
  projectId,
  title,
  active,
  actions,
  onListen,
  listening,
  onSettings,
}: {
  projectId: string;
  title: string | null;
  active: ProjectTab;
  /** Extra controls on the right, used by pages other than the studio. */
  actions?: ReactNode;
  onListen?: (() => void) | undefined;
  listening?: boolean;
  onSettings?: (() => void) | undefined;
}) {
  return (
    <div className="gn-st-bar">
      <div className="gn-st-bar-left">
        <nav aria-label="Breadcrumb" className="gn-crumbs">
          <a href="/app" className="gn-link">
            Back to projects
          </a>
          <span aria-hidden="true">/</span>
          {title !== null ? (
            <h1 className="gn-st-title">{title}</h1>
          ) : (
            <span className="gn-st-muted">Project</span>
          )}
        </nav>
        <nav aria-label="Project tabs" className="gn-ptabs">
          {TABS.map((tab) => (
            <a
              key={tab.id}
              href={`/app/${projectId}${tab.path}`}
              aria-current={tab.id === active ? "page" : undefined}
              className={tab.id === "export" ? "gn-studio-export-link" : undefined}
            >
              {tab.label}
            </a>
          ))}
        </nav>
      </div>
      {(onListen || onSettings || actions) && (
        <div className="gn-row" style={{ gap: "var(--gn-space-2)" }}>
          {actions}
          {onListen && (
            <button
              type="button"
              className="gn-button gn-button--secondary gn-button--sm"
              aria-pressed={listening}
              onClick={onListen}
            >
              {listening ? "Back to review" : "Listen"}
            </button>
          )}
          {onSettings && (
            <button
              type="button"
              className="gn-button gn-button--secondary gn-button--sm"
              onClick={onSettings}
            >
              Settings
            </button>
          )}
        </div>
      )}
    </div>
  );
}

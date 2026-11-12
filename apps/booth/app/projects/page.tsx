"use client";

import { useRef, useState } from "react";
import { notify } from "../../src/announce";
import { Dialog } from "../components/dialog";

interface ProjectItem {
  id: string;
  name: string;
  aspect: string;
  duration: string;
  cues: number;
  reviewed: number;
  statusText: string;
  statusBadge: "approved" | "draft" | "extended" | "danger";
  lastOpened: string;
}

const INITIAL_PROJECTS: ProjectItem[] = [
  {
    id: "nosferatu-reel-1",
    name: "Nosferatu, opening reel (Sample)",
    aspect: "16:9",
    duration: "2 min 14 s",
    cues: 6,
    reviewed: 3,
    statusText: "In review",
    statusBadge: "draft",
    lastOpened: "Today, 14:32",
  },
  {
    id: "caligari-fair",
    name: "Cabinet of Dr. Caligari, fair scene (Sample)",
    aspect: "16:9",
    duration: "1 min 48 s",
    cues: 0,
    reviewed: 0,
    statusText: "Analyzing, stage 3 of 7",
    statusBadge: "extended",
    lastOpened: "Today, 13:05",
  },
  {
    id: "nosferatu-ship",
    name: "Nosferatu, ship sequence (Sample)",
    aspect: "16:9",
    duration: "1 min 02 s",
    cues: 9,
    reviewed: 9,
    statusText: "Ready to export",
    statusBadge: "approved",
    lastOpened: "Yesterday",
  },
];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [projectToDelete, setProjectToDelete] = useState<ProjectItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  const filtered = projects.filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()));

  function confirmDelete(project: ProjectItem) {
    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    setProjectToDelete(null);
    headingRef.current?.focus();
    notify(`Deleted ${project.name} from this fixture list.`);
  }

  return (
    <div className="gn-main">
      {/* Top action bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "var(--gn-space-6)",
          flexWrap: "wrap",
          gap: "var(--gn-space-4)",
        }}
      >
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="gn-headline" style={{ margin: 0 }}>
            Projects
          </h1>
          <p style={{ margin: "4px 0 0", color: "var(--gn-text-secondary)", fontSize: "14px" }}>
            Manage audio description projects. This list is fixture data, not saved projects.
          </p>
        </div>

        <div style={{ display: "flex", gap: "var(--gn-space-3)", alignItems: "center" }}>
          <input
            type="search"
            placeholder="Search projects..."
            className="gn-input"
            style={{ width: "100%", maxWidth: "220px" }}
            aria-label="Search projects"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <a href="/projects/new" className="gn-button gn-button--primary">
            New project
          </a>
        </div>
      </div>

      {/* Projects Table */}
      <div className="gn-table-container">
        <table className="gn-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Frame</th>
              <th>Length</th>
              <th>Cues</th>
              <th>Review progress</th>
              <th>Last opened</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id}>
                <td>
                  <a
                    href="/studio"
                    style={{
                      color: "var(--gn-text-primary)",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.textDecoration = "underline")}
                    onMouseLeave={(e) => (e.currentTarget.style.textDecoration = "none")}
                  >
                    {p.name}
                  </a>
                </td>
                <td
                  className="gn-mono"
                  style={{ fontSize: "var(--gn-text-xs)", color: "var(--gn-text-tertiary)" }}
                >
                  {p.aspect}
                </td>
                <td className="gn-mono">{p.duration}</td>
                <td className="gn-mono">{p.cues} cues</td>
                <td>
                  <span className={`gn-badge gn-badge--${p.statusBadge}`}>{p.statusText}</span>
                </td>
                <td
                  className="gn-mono"
                  style={{ color: "var(--gn-text-tertiary)", fontSize: "12px" }}
                >
                  {p.lastOpened}
                </td>
                <td style={{ textAlign: "right" }}>
                  <div style={{ display: "inline-flex", gap: "var(--gn-space-2)" }}>
                    <a href="/studio" className="gn-button gn-button--sm">
                      Open Studio
                    </a>
                    <button
                      type="button"
                      className="gn-button gn-button--danger gn-button--sm"
                      onClick={() => setProjectToDelete(p)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Retention note footer line */}
      <p className="gn-hint" style={{ marginTop: "var(--gn-space-4)" }}>
        Retention (30 days) applies once projects are stored on a service. That is Planned.
      </p>

      {/* S16.3 Destructive Dialog: Delete project */}
      {projectToDelete && (
        <Dialog
          title="Delete this project"
          onClose={() => setProjectToDelete(null)}
          initialFocus={cancelButtonRef}
        >
          <p
            style={{
              fontSize: "14px",
              color: "var(--gn-text-secondary)",
              lineHeight: "1.5",
              margin: "0 0 var(--gn-space-3)",
            }}
          >
            This will remove video, frames, cues and audit records for:
          </p>
          <p
            className="gn-mono"
            style={{
              fontSize: "13px",
              color: "var(--gn-text-primary)",
              background: "var(--gn-surface-2)",
              padding: "var(--gn-space-2) var(--gn-space-3)",
              borderRadius: "var(--gn-radius-sm)",
              margin: "0 0 var(--gn-space-3)",
              overflowWrap: "anywhere",
            }}
          >
            {projectToDelete.name}
          </p>
          <p
            style={{
              fontSize: "13px",
              color: "var(--gn-danger)",
              fontWeight: 600,
              margin: "0 0 var(--gn-space-6)",
            }}
          >
            This cannot be undone. This list is a fixture, so nothing on a server is deleted.
          </p>
          <div className="gn-row" style={{ justifyContent: "flex-end" }}>
            <button
              ref={cancelButtonRef}
              type="button"
              className="gn-button"
              onClick={() => setProjectToDelete(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="gn-button gn-button--danger"
              onClick={() => confirmDelete(projectToDelete)}
            >
              Delete project and all its data
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

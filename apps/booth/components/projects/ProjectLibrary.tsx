"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { announce, announceAlert } from "../../src/announce";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ACCESS_EVENT } from "../session/AccessControl";

/** Shown before upload (AC-LIST-1). These match the server limits in lib/projects.ts. */
const MAX_UPLOAD_MB = 500;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const UPLOAD_TYPES = ["video/mp4", "video/webm"];

export interface ProjectListItem {
  id: string;
  title: string;
  state: string;
  clipLengthMs: number;
  owned: boolean;
}

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; projects: ProjectListItem[]; nextCursor: string | null };

/** Turns a failed response into "CODE: message". Never shows a raw body or a stack trace. */
async function failureText(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    if (body.error?.code && body.error.message) return `${body.error.code}: ${body.error.message}`;
  } catch {
    // Fall through to the status line.
  }
  return `Request failed with status ${res.status}.`;
}

/** Client-side check of the file before any request. The server checks it again. */
export function fileProblem(file: { type: string; size: number }): string | null {
  if (!UPLOAD_TYPES.includes(file.type)) return "The file must be an MP4 or WebM video.";
  if (file.size > MAX_UPLOAD_BYTES) return `The file must be ${MAX_UPLOAD_MB} MB or smaller.`;
  if (file.size === 0) return "The file is empty.";
  return null;
}

export function ProjectLibrary() {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [title, setTitle] = useState("");
  const [cast, setCast] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<ProjectListItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  // F06: one page request at a time; a reload invalidates any page still in flight.
  const [moreBusy, setMoreBusy] = useState(false);
  const loadMoreGeneration = useRef(0);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const titleId = useId();
  const fileId = useId();
  const castId = useId();
  const errorId = useId();
  const limitsId = useId();
  const [access, setAccess] = useState<"loading" | "visitor" | "describer">("loading");

  // Creating a project is a describer action. The server enforces it; the UI shows the gate before
  // the user fills in a form that would be refused. A failed read is treated as a visitor, the safe
  // side, so the form never offers an action the server would reject.
  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`status ${res.status}`);
        const body = (await res.json()) as { session?: { class?: string } };
        if (active) setAccess(body.session?.class === "describer" ? "describer" : "visitor");
      })
      .catch(() => {
        if (active) setAccess("visitor");
      });
    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(async () => {
    loadMoreGeneration.current += 1;
    setMoreBusy(false);
    setLoad({ status: "loading" });
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (!res.ok) {
        setLoad({ status: "error", message: await failureText(res) });
        return;
      }
      const body = (await res.json()) as {
        projects: ProjectListItem[];
        nextCursor?: string | null;
      };
      setLoad({ status: "ready", projects: body.projects, nextCursor: body.nextCursor ?? null });
    } catch {
      setLoad({
        status: "error",
        message: "The project list could not be loaded. Check the connection.",
      });
    }
  }, []);

  /** Reads the next page and adds it to the list (the server pages by 50, REQ-STU-019). */
  async function loadMore(cursor: string) {
    if (moreBusy) return;
    const generation = ++loadMoreGeneration.current;
    setMoreBusy(true);
    setMoreError(null);
    try {
      const res = await fetch(`/api/projects?cursor=${encodeURIComponent(cursor)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        if (generation !== loadMoreGeneration.current) return;
        setMoreError(await failureText(res));
        return;
      }
      const body = (await res.json()) as {
        projects: ProjectListItem[];
        nextCursor?: string | null;
      };
      if (generation !== loadMoreGeneration.current) return;
      setLoad((prev) =>
        prev.status === "ready"
          ? {
              status: "ready",
              projects: [...prev.projects, ...body.projects],
              nextCursor: body.nextCursor ?? null,
            }
          : prev,
      );
    } catch {
      if (generation !== loadMoreGeneration.current) return;
      setMoreError("More projects could not be loaded. Check the connection.");
    } finally {
      if (generation === loadMoreGeneration.current) setMoreBusy(false);
    }
  }

  useEffect(() => {
    void reload();
    // A visitor who enters the invite code sees the projects a describer can open.
    const onAccess = () => void reload();
    window.addEventListener(ACCESS_EVENT, onAccess);
    return () => window.removeEventListener(ACCESS_EVENT, onAccess);
  }, [reload]);

  async function createAndUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = title.trim();
    const file = fileInput.current?.files?.[0];
    if (name === "") return setFormError("Enter a title for the clip.");
    if (!file) return setFormError("Choose a video file to upload.");
    const problem = fileProblem(file);
    if (problem) return setFormError(problem);

    setFormError(null);
    setBusy(true);
    announce("Creating project.");
    try {
      const names = cast
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "");
      const created = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: name, cast: names }),
      });
      if (!created.ok) throw new Error(await failureText(created));
      const { project } = (await created.json()) as { project: { id: string } };

      const signed = await fetch(`/api/projects/${project.id}/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, sizeBytes: file.size }),
      });
      if (!signed.ok) {
        throw new Error(
          `The project was created, but the upload could not start. ${await failureText(signed)}`,
        );
      }
      const { url } = (await signed.json()) as { url: string };
      const put = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) {
        throw new Error(
          `The project was created, but the upload failed with status ${put.status}. Delete the project and try again.`,
        );
      }
      setTitle("");
      setCast("");
      if (fileInput.current) fileInput.current.value = "";
      announce("Upload finished. The project is ready for analysis.");
      await reload();
    } catch (error) {
      // A TypeError here is fetch failing to send (for example "Failed to fetch"). Show a plain message
      // instead of the browser's wording. Errors the page wrote itself already read as plain text.
      const message =
        error instanceof TypeError
          ? "The request could not be sent. Check the connection and try again."
          : error instanceof Error
            ? error.message
            : "The project could not be created.";
      setFormError(message);
      announceAlert(message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleteError(null);
    try {
      const res = await fetch(`/api/projects/${toDelete.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        setDeleteError(await failureText(res));
        return;
      }
      announce(`Deleted ${toDelete.title}.`);
      setToDelete(null);
      await reload();
    } catch {
      setDeleteError("The project could not be deleted. Check the connection and try again.");
    }
  }

  return (
    <div className="gn-stack">
      <section className="gn-card" aria-labelledby={`${titleId}-heading`}>
        <h2 id={`${titleId}-heading`} className="gn-headline" style={{ margin: 0 }}>
          New project
        </h2>
        <form className="gn-stack" onSubmit={createAndUpload} noValidate>
          <div className="gn-field">
            <label className="gn-label" htmlFor={titleId}>
              Title
            </label>
            <input
              id={titleId}
              className="gn-input"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              aria-describedby={formError ? errorId : undefined}
              required
            />
          </div>
          <div className="gn-field">
            <label className="gn-label" htmlFor={castId}>
              Cast names, one per line (optional)
            </label>
            <textarea
              id={castId}
              className="gn-textarea"
              rows={3}
              value={cast}
              onChange={(e) => setCast(e.target.value)}
            />
          </div>
          <div className="gn-field">
            <label className="gn-label" htmlFor={fileId}>
              Video file
            </label>
            <p id={limitsId} className="gn-hint">
              MP4 or WebM, {MAX_UPLOAD_MB} MB at most. The video and any exports are kept for 30
              days. Cues and the audit log stay until you delete the project.
            </p>
            <input
              id={fileId}
              ref={fileInput}
              type="file"
              accept="video/mp4,video/webm"
              aria-describedby={formError ? `${limitsId} ${errorId}` : limitsId}
            />
          </div>
          {formError && (
            <p id={errorId} role="alert" className="gn-hint">
              {formError}
            </p>
          )}
          {access === "visitor" && (
            <p className="gn-hint" role="status">
              Creating a project needs a describer session. Use the invite code in the header to
              unlock it.
            </p>
          )}
          <div>
            <Button type="submit" variant="primary" disabled={busy || access !== "describer"}>
              {busy
                ? "Uploading"
                : access === "visitor"
                  ? "Invite required"
                  : access === "loading"
                    ? "Checking access"
                    : "Create project and upload"}
            </Button>
          </div>
        </form>
      </section>

      <section aria-labelledby={`${titleId}-list`}>
        <h2 id={`${titleId}-list`} className="gn-headline" style={{ margin: 0 }}>
          Projects
        </h2>
        {load.status === "loading" && <p>Loading projects.</p>}
        {load.status === "error" && (
          <div role="alert">
            <p>{load.message}</p>
            <Button onClick={() => void reload()}>Try again</Button>
          </div>
        )}
        {load.status === "ready" && load.projects.length === 0 && (
          <p>No projects yet. Create one above to start.</p>
        )}
        {load.status === "ready" && load.projects.length > 0 && (
          <>
            <div className="gn-table-container">
              <table className="gn-table">
                <caption className="gn-visually-hidden">Projects you can open or delete</caption>
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">State</th>
                    <th scope="col">Clip length</th>
                    <th scope="col">Access</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {load.projects.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <a href={`/app/${p.id}`} className="gn-link">
                          {p.title}
                        </a>
                      </td>
                      <td>
                        <span className="gn-tag" data-state={p.state}>
                          {p.state}
                        </span>
                      </td>
                      <td className="gn-mono">
                        {p.clipLengthMs > 0
                          ? `${Math.round(p.clipLengthMs / 1000)} s`
                          : "Known after upload"}
                      </td>
                      <td>{p.owned ? "Yours" : "Published or demo"}</td>
                      <td>
                        {p.owned && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={access !== "describer"}
                            onClick={() => {
                              setDeleteError(null);
                              setToDelete(p);
                            }}
                          >
                            <span aria-hidden="true">Delete</span>
                            <span className="gn-visually-hidden">Delete {p.title}</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {load.nextCursor !== null && (
              <div className="gn-row">
                <Button
                  disabled={moreBusy}
                  onClick={() => void loadMore(load.nextCursor as string)}
                >
                  {moreBusy ? "Loading more projects" : "Load more projects"}
                </Button>
                {moreError && <p role="alert">{moreError}</p>}
              </div>
            )}
          </>
        )}
      </section>

      {toDelete && (
        <Dialog title={`Delete ${toDelete.title}?`} onClose={() => setToDelete(null)}>
          <p>
            The video, cues, decisions and audio for this project are removed. This cannot be
            undone.
          </p>
          {deleteError && <p role="alert">{deleteError}</p>}
          <div className="gn-row" style={{ justifyContent: "flex-end" }}>
            <Button onClick={() => setToDelete(null)}>Keep project</Button>
            <Button variant="danger" onClick={() => void confirmDelete()}>
              Delete project
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import type { DragEvent } from "react";
import { notify } from "../../../src/announce";
import { checkUpload, formatBytes, UPLOAD_LIMITS } from "../../../src/upload";
import type { UploadCheck } from "../../../src/upload";

const DEMOS = [
  { name: "Nosferatu, opening reel", length: "2 min 14 s" },
  { name: "Cabinet of Dr. Caligari, fair scene", length: "1 min 48 s" },
  { name: "Nosferatu, ship sequence", length: "1 min 02 s" },
];

export default function NewProjectPage() {
  const [name, setName] = useState("");
  const [file, setFile] = useState<{ name: string; check: UploadCheck } | null>(null);
  const [over, setOver] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const picker = useRef<HTMLInputElement | null>(null);

  function take(f: File | undefined) {
    if (!f) return;
    const check = checkUpload({ name: f.name, size: f.size, type: f.type });
    setFile({ name: f.name, check });
    if (!name) setName(f.name.replace(/\.[^.]+$/, ""));
    notify(check.ok ? `${f.name} is within the limits.` : `${f.name}: ${check.reason}`);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files[0]);
  }

  const nameError = submitted && name.trim() === "" ? "Enter a project name." : "";
  const fileError = submitted && !file ? "Choose a video file or open a demo clip." : "";

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (name.trim() === "" || !file || !file.check.ok) return;
    notify("Upload is Planned. Nothing was sent. Opening the analysis preview.");
    window.location.assign(`/projects/new/analysis?name=${encodeURIComponent(name.trim())}`);
  }

  return (
    <div className="gn-main" style={{ maxWidth: "880px" }}>
      <nav aria-label="Breadcrumb" className="gn-row" style={{ fontSize: "13px" }}>
        <a href="/projects" className="gn-link">
          Projects
        </a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">New project</span>
      </nav>
      <h1 className="gn-headline" style={{ margin: "var(--gn-space-2) 0" }}>
        New project
      </h1>
      <p className="gn-lede">
        Upload a video clip, or review a pre-analyzed silent film clip right away.
      </p>
      <p className="gn-hint" role="note">
        Uploading is Planned. This form checks your file in the browser and sends nothing.
      </p>

      <form onSubmit={onSubmit} noValidate className="gn-stack" aria-label="New project">
        <div
          className="gn-drop"
          data-over={over}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <p style={{ margin: "0 0 var(--gn-space-2)" }}>Drop a video here or choose a file</p>
          <input
            ref={picker}
            id="gn-file"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
            className="gn-visually-hidden"
            aria-describedby="gn-limits"
            onChange={(e) => take(e.target.files?.[0])}
          />
          <button type="button" className="gn-button" onClick={() => picker.current?.click()}>
            Choose a file
          </button>
          <ul
            id="gn-limits"
            className="gn-hint"
            style={{ listStyle: "none", padding: 0, margin: "var(--gn-space-3) 0 0" }}
          >
            <li>Length: up to {UPLOAD_LIMITS.maxSeconds} seconds (default)</li>
            <li>File size: up to {formatBytes(UPLOAD_LIMITS.maxBytes)} (default)</li>
            <li>Formats: MP4, WebM or MOV</li>
            <li>Target 60 to 180 seconds. Feature-length films are out of scope.</li>
          </ul>
        </div>
        {fileError && (
          <p role="alert" style={{ color: "var(--gn-danger)", margin: 0 }}>
            {fileError}
          </p>
        )}
        {file && (
          <div className="gn-panel gn-row" style={{ justifyContent: "space-between" }}>
            <div>
              <p className="gn-mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
                {file.name}
              </p>
              <p
                role="status"
                style={{
                  margin: 0,
                  fontSize: "13px",
                  color: file.check.ok ? "var(--gn-success)" : "var(--gn-danger)",
                }}
              >
                {file.check.ok
                  ? `Within limits. ${formatBytes(file.check.size)}. Length is checked at analysis.`
                  : file.check.reason}
              </p>
            </div>
            <button
              type="button"
              className="gn-button gn-button--sm"
              onClick={() => {
                setFile(null);
                if (picker.current) picker.current.value = "";
                notify("File removed.");
              }}
            >
              Remove
            </button>
          </div>
        )}

        <div className="gn-field">
          <label className="gn-label" htmlFor="gn-name">
            Project name
          </label>
          <input
            id="gn-name"
            className="gn-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "gn-name-err" : undefined}
          />
          {nameError && (
            <p id="gn-name-err" role="alert" style={{ color: "var(--gn-danger)", margin: 0 }}>
              {nameError}
            </p>
          )}
        </div>
        <div className="gn-row">
          <button type="submit" className="gn-button gn-button--primary">
            Create project
          </button>
          <a href="/projects" className="gn-button">
            Cancel
          </a>
        </div>
      </form>

      <section aria-labelledby="demo-heading" style={{ marginTop: "var(--gn-space-8)" }}>
        <h2 id="demo-heading" className="gn-subtitle">
          Or start from a demo clip
        </h2>
        <p className="gn-hint">
          Demo clips are already analyzed. Cue text is an invented sample (fixture data). No video
          is bundled.
        </p>
        <div className="gn-grid-3">
          {DEMOS.map((d) => (
            <div key={d.name} className="gn-card gn-stack" style={{ gap: "var(--gn-space-2)" }}>
              <strong>{d.name}</strong>
              <span className="gn-mono" style={{ fontSize: "12px" }}>
                {d.length}
              </span>
              <a href="/demo" className="gn-button gn-button--sm">
                Open this clip
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

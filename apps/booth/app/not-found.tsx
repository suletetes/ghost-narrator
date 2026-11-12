"use client";

export default function NotFound() {
  return (
    <div className="gn-main" style={{ maxWidth: "640px", paddingTop: "var(--gn-space-12)" }}>
      <p
        className="gn-mono"
        style={{
          fontSize: "12px",
          color: "var(--gn-text-tertiary)",
          margin: "0 0 var(--gn-space-2)",
        }}
      >
        Code: E_NOT_FOUND
      </p>
      <h1 className="gn-headline" style={{ fontSize: "2rem", margin: "0 0 var(--gn-space-3)" }}>
        We could not find that page
      </h1>
      <p className="gn-lede">The link may be old, or the project may have been deleted.</p>
      <div
        style={{
          display: "flex",
          gap: "var(--gn-space-3)",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <button
          type="button"
          className="gn-button gn-button--primary"
          onClick={() => {
            if (typeof window !== "undefined") window.history.back();
          }}
        >
          Go back
        </button>
        <a href="/" className="gn-button">
          Home
        </a>
        <a href="/demo" className="gn-button">
          Demo
        </a>
        <a href="/projects" className="gn-button">
          Projects
        </a>
      </div>
    </div>
  );
}

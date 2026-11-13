import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ghost Narrator",
  description: "A person approves every line of audio description.",
};

export default function HomePage() {
  return (
    <div className="gn-main">
      {/* Intro Hero Grid */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
          gap: "var(--gn-space-8)",
          alignItems: "start",
          marginBottom: "var(--gn-space-12)",
        }}
      >
        <div>
          <h1 className="gn-display" style={{ textWrap: "balance" }}>
            A person approves every line of audio description.
          </h1>
          <p className="gn-lede">
            Ghost Narrator drafts descriptions from video frames. You review each one. A scheduler
            places the approved lines so none lands on speech, on another description, or on a title
            card being read aloud.
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--gn-space-4)",
              marginBottom: "var(--gn-space-4)",
            }}
          >
            <a href="/demo" className="gn-button gn-button--primary gn-button--lg">
              Open the demo
            </a>
            <a href="/about" className="gn-button gn-button--lg">
              How it works
            </a>
          </div>

          <p
            className="gn-mono"
            style={{ fontSize: "var(--gn-text-xs)", color: "var(--gn-text-tertiary)" }}
          >
            Pre-alpha. The scheduler and studio review are live in demo mode.
          </p>
        </div>

        {/* Right side preview visual */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--gn-space-3)" }}>
          <div
            style={{
              aspectRatio: "16/9",
              background: "var(--gn-surface-0)",
              border: "var(--gn-hairline) solid var(--gn-border)",
              borderRadius: "var(--gn-radius-sm)",
              padding: "var(--gn-space-3)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "var(--gn-text-xs)",
                color: "var(--gn-text-tertiary)",
              }}
              className="gn-mono"
            >
              <span>Frame from Nosferatu (1922), public domain</span>
              <span>24 fps</span>
            </div>
            <div style={{ textAlign: "center", color: "var(--gn-text-secondary)" }}>
              <div
                style={{
                  fontStyle: "italic",
                  fontFamily: "var(--gn-font-display)",
                  fontSize: "1.25rem",
                  color: "var(--gn-text-secondary)",
                }}
              >
                &ldquo;Villagers at the inn go still...&rdquo;
              </div>
            </div>
            <div
              style={{
                textAlign: "right",
                fontSize: "var(--gn-text-xs)",
                color: "var(--gn-text-secondary)",
              }}
              className="gn-mono"
            >
              Timecode 00:00:12:10
            </div>
          </div>

          {/* Sample Cue Strip */}
          <div
            className="gn-card"
            style={{ display: "flex", flexDirection: "column", gap: "var(--gn-space-2)" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "var(--gn-text-xs)",
              }}
              className="gn-mono"
            >
              <span style={{ color: "var(--gn-accent)" }}>00:00:12:10 to 00:00:15:05</span>
              <span style={{ color: "var(--gn-text-tertiary)", textTransform: "uppercase" }}>
                Sample
              </span>
            </div>
            <p style={{ margin: 0, fontSize: "14px", lineHeight: "1.4" }}>
              Hutter, in a high-collared coat, bends over a trunk and folds a map across his knee.
            </p>
            <div style={{ display: "flex", gap: "var(--gn-space-2)" }}>
              <span className="gn-badge gn-badge--approved">Approved</span>
              <span className="gn-badge gn-badge--placed">Placed</span>
            </div>
          </div>
        </div>
      </section>

      {/* How a line gets on the track */}
      <section
        style={{
          borderTop: "var(--gn-hairline) solid var(--gn-border)",
          paddingTop: "var(--gn-space-8)",
          marginBottom: "var(--gn-space-12)",
        }}
      >
        <h2 className="gn-headline">How a line gets on the track</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
            border: "var(--gn-hairline) solid var(--gn-border)",
            borderRadius: "var(--gn-radius-sm)",
            background: "var(--gn-surface-1)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "var(--gn-space-4)",
              borderRight: "var(--gn-hairline) solid var(--gn-border)",
            }}
          >
            <span
              className="gn-mono"
              style={{ color: "var(--gn-accent)", fontSize: "13px", fontWeight: 600 }}
            >
              1 Draft
            </span>
            <p
              style={{
                margin: "var(--gn-space-2) 0 0",
                color: "var(--gn-text-secondary)",
                fontSize: "14px",
              }}
            >
              The model writes a candidate from a frame.
            </p>
          </div>
          <div
            style={{
              padding: "var(--gn-space-4)",
              borderRight: "var(--gn-hairline) solid var(--gn-border)",
            }}
          >
            <span
              className="gn-mono"
              style={{ color: "var(--gn-accent)", fontSize: "13px", fontWeight: 600 }}
            >
              2 Review
            </span>
            <p
              style={{
                margin: "var(--gn-space-2) 0 0",
                color: "var(--gn-text-secondary)",
                fontSize: "14px",
              }}
            >
              You approve, edit or reject.
            </p>
          </div>
          <div
            style={{
              padding: "var(--gn-space-4)",
              borderRight: "var(--gn-hairline) solid var(--gn-border)",
            }}
          >
            <span
              className="gn-mono"
              style={{ color: "var(--gn-accent)", fontSize: "13px", fontWeight: 600 }}
            >
              3 Place
            </span>
            <p
              style={{
                margin: "var(--gn-space-2) 0 0",
                color: "var(--gn-text-secondary)",
                fontSize: "14px",
              }}
            >
              The scheduler finds a gap.
            </p>
          </div>
          <div style={{ padding: "var(--gn-space-4)" }}>
            <span
              className="gn-mono"
              style={{ color: "var(--gn-accent)", fontSize: "13px", fontWeight: 600 }}
            >
              4 Export
            </span>
            <p
              style={{
                margin: "var(--gn-space-2) 0 0",
                color: "var(--gn-text-secondary)",
                fontSize: "14px",
              }}
            >
              A WebVTT track and an optional audio mix.
            </p>
          </div>
        </div>
      </section>

      {/* Core Guarantee */}
      <section
        className="gn-panel"
        style={{
          border: "var(--gn-hairline) solid var(--gn-border-strong)",
          marginBottom: "var(--gn-space-12)",
        }}
      >
        <h2
          className="gn-mono"
          style={{
            fontSize: "var(--gn-text-xs)",
            color: "var(--gn-accent)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            margin: "0 0 var(--gn-space-2)",
          }}
        >
          Core guarantee
        </h2>
        <p
          className="gn-headline"
          style={{ fontSize: "18px", lineHeight: "1.5", margin: "0 0 var(--gn-space-2)" }}
        >
          No description is ever scheduled on top of speech, on top of another description, or on
          top of a title card being read aloud, and every approved line fits its window or becomes a
          labeled pause.
        </p>
        <p style={{ margin: 0, color: "var(--gn-text-secondary)", fontSize: "14px" }}>
          Ghost Narrator supports a WCAG 1.2.5 workflow. It does not certify that a video conforms
          to WCAG.
        </p>
      </section>

      {/* Sourced Facts Section (REQ-PRD-005) */}
      <section
        style={{
          borderTop: "var(--gn-hairline) solid var(--gn-border)",
          paddingTop: "var(--gn-space-8)",
          marginBottom: "var(--gn-space-12)",
        }}
      >
        <h2 className="gn-headline">Sourced facts</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
            gap: "var(--gn-space-4)",
          }}
        >
          <div className="gn-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "var(--gn-space-2)",
              }}
            >
              <span
                className="gn-mono"
                style={{ fontSize: "12px", color: "var(--gn-text-primary)", fontWeight: 600 }}
              >
                Pure scheduler engine
              </span>
              <span className="gn-badge gn-badge--approved">Verified</span>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: "var(--gn-text-secondary)",
                lineHeight: "1.5",
              }}
            >
              1,000 property test runs pass with 0 counterexamples across randomized speech, title
              card, and cue collision scenarios.
            </p>
          </div>

          <div className="gn-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "var(--gn-space-2)",
              }}
            >
              <span
                className="gn-mono"
                style={{ fontSize: "12px", color: "var(--gn-text-primary)", fontWeight: 600 }}
              >
                WCAG color contrast
              </span>
              <span className="gn-badge gn-badge--approved">Verified</span>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: "var(--gn-text-secondary)",
                lineHeight: "1.5",
              }}
            >
              Every declared token pair mathematically meets 4.5:1 text or 3.0:1 boundary and
              graphic minimums in both dark and light themes.
            </p>
          </div>

          <div className="gn-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "var(--gn-space-2)",
              }}
            >
              <span
                className="gn-mono"
                style={{ fontSize: "12px", color: "var(--gn-text-primary)", fontWeight: 600 }}
              >
                Voice synthesis cost
              </span>
              <span className="gn-tag">Assumption</span>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: "var(--gn-text-secondary)",
                lineHeight: "1.5",
              }}
            >
              Polly Neural rendering estimated at $0.003 per two-minute clip based on character
              volume. See docs/COST.md for calculations.
            </p>
          </div>
        </div>
      </section>

      {/* Status Breakdown */}
      <section
        style={{
          borderTop: "var(--gn-hairline) solid var(--gn-border)",
          paddingTop: "var(--gn-space-8)",
        }}
      >
        <h2 className="gn-headline">Status</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
            gap: "var(--gn-space-4)",
          }}
        >
          <div className="gn-panel">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--gn-space-2)",
                marginBottom: "var(--gn-space-3)",
              }}
            >
              <span className="gn-badge gn-badge--approved">Done</span>
              <span style={{ fontSize: "13px", color: "var(--gn-text-secondary)" }}>
                Completed foundations
              </span>
            </div>
            <ul
              style={{
                margin: 0,
                paddingLeft: "var(--gn-space-4)",
                fontSize: "14px",
                lineHeight: "1.8",
              }}
            >
              <li>Full formal specifications (BS-T15, Engine team)</li>
              <li>Core scheduling and lifecycle pure engine (BS-T01, Engine team)</li>
              <li>Mathematical property-based testing suites (BS-T02, Engine team)</li>
            </ul>
          </div>

          <div className="gn-panel">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--gn-space-2)",
                marginBottom: "var(--gn-space-3)",
              }}
            >
              <span className="gn-badge gn-badge--draft">Planned</span>
              <span style={{ fontSize: "13px", color: "var(--gn-text-secondary)" }}>
                Upcoming pipeline
              </span>
            </div>
            <ul
              style={{
                margin: 0,
                paddingLeft: "var(--gn-space-4)",
                fontSize: "14px",
                lineHeight: "1.8",
              }}
            >
              <li>
                Automated video vision worker (
                <span style={{ color: "var(--gn-danger)" }}>No owner yet</span>)
              </li>
              <li>
                AWS Polly Neural voice synthesis mixer (
                <span style={{ color: "var(--gn-danger)" }}>No owner yet</span>)
              </li>
              <li>
                Multi-user collaboration and permissions (
                <span style={{ color: "var(--gn-danger)" }}>No owner yet</span>)
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

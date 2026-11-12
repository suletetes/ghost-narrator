import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Ghost Narrator: architectural principles, visual identity and verification evidence.",
};

export default function AboutPage() {
  return (
    <div className="gn-main" style={{ maxWidth: "72ch" }}>
      <div style={{ marginBottom: "var(--gn-space-8)" }}>
        <h1 className="gn-headline" style={{ fontSize: "2rem", margin: 0 }}>
          About
        </h1>
        <p className="gn-lede">
          Ghost Narrator is a studio where AI drafts audio description from video frames, a human
          describer approves every line, and a scheduler places each approved line so it never
          collides with speech, other cues, or title cards read aloud.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--gn-space-8)" }}>
        {/* Section: How a description is made */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">How a description is made</h2>
          <ol
            style={{
              margin: 0,
              paddingLeft: "var(--gn-space-4)",
              fontSize: "14px",
              lineHeight: "1.8",
              color: "var(--gn-text-primary)",
            }}
          >
            <li>
              <strong>Analyze:</strong> Key video frames are extracted and processed by vision
              models to generate candidate descriptions.
            </li>
            <li>
              <strong>Review:</strong> The describer reviews each candidate line in the studio. You
              approve, edit, or reject.
            </li>
            <li>
              <strong>Place:</strong> The deterministic scheduler places approved lines strictly
              into detected dialogue gaps.
            </li>
            <li>
              <strong>Export:</strong> A standard WebVTT description track and optional mixed audio
              deliverables are produced.
            </li>
          </ol>
        </section>

        {/* Section: What the scheduler guarantees */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">What the scheduler guarantees</h2>
          <ul
            style={{
              margin: 0,
              paddingLeft: "var(--gn-space-4)",
              fontSize: "14px",
              lineHeight: "1.8",
              color: "var(--gn-text-primary)",
            }}
          >
            <li>No description ever overlaps with dialogue.</li>
            <li>No description ever overlaps with another description.</li>
            <li>No description ever overlaps with a title card being read aloud.</li>
            <li>Every approved cue fits its gap or becomes an explicit, labeled pause.</li>
          </ul>
        </section>

        {/* Section: What is not built yet (The Planned list) */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">What is not built yet</h2>
          <div className="gn-table-container">
            <table className="gn-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Scope</th>
                  <th>Status</th>
                  <th>Owner</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>BS-T15</td>
                  <td>Home and About screens</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Done</span>
                  </td>
                  <td className="gn-mono">Engine team</td>
                </tr>
                <tr>
                  <td>BS-T13</td>
                  <td>Demo mode and review runner</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Done</span>
                  </td>
                  <td className="gn-mono">Engine team</td>
                </tr>
                <tr>
                  <td>BS-T05</td>
                  <td>Projects library and upload panel</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Done</span>
                  </td>
                  <td className="gn-mono">Studio team</td>
                </tr>
                <tr>
                  <td>BS-T06</td>
                  <td>Studio 3-pane editor layout</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Done</span>
                  </td>
                  <td className="gn-mono">Studio team</td>
                </tr>
                <tr>
                  <td>BS-T11</td>
                  <td>Export deliverables and sidecar</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Done</span>
                  </td>
                  <td className="gn-mono">Studio team</td>
                </tr>
                <tr>
                  <td>BS-T12</td>
                  <td>Decision audit log table</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Done</span>
                  </td>
                  <td className="gn-mono">Studio team</td>
                </tr>
                <tr>
                  <td>Vision worker</td>
                  <td>Automated server-side keyframe analysis</td>
                  <td>
                    <span className="gn-badge gn-badge--draft">Planned</span>
                  </td>
                  <td className="gn-mono" style={{ color: "var(--gn-danger)" }}>
                    No owner yet
                  </td>
                </tr>
                <tr>
                  <td>Audio mix worker</td>
                  <td>Cloud synthesizer pipeline (AWS Polly Neural)</td>
                  <td>
                    <span className="gn-badge gn-badge--draft">Planned</span>
                  </td>
                  <td className="gn-mono" style={{ color: "var(--gn-danger)" }}>
                    No owner yet
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section: Limits and honest claims */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">Limits and honest claims</h2>
          <p
            style={{
              fontSize: "14px",
              lineHeight: "1.6",
              color: "var(--gn-text-secondary)",
              margin: "0 0 var(--gn-space-3)",
            }}
          >
            Ghost Narrator supports a WCAG 1.2.5 diagnostic workflow. It does not certify that any
            video conforms to WCAG.
          </p>
          <p
            style={{
              fontSize: "14px",
              lineHeight: "1.6",
              color: "var(--gn-text-secondary)",
              margin: 0,
            }}
          >
            Standard browser video players do not synthesize speech directly from WebVTT description
            tracks (W3C technique H96). For general consumer viewing, an exported audio mix track is
            recommended.
          </p>
        </section>

        {/* Section: Verification and proof */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">Verification evidence</h2>
          <div className="gn-table-container">
            <table className="gn-table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Scope</th>
                  <th>Result</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Property tests</strong>
                  </td>
                  <td>Core scheduler and lifecycle pure functions</td>
                  <td className="gn-mono">1,000 runs, 0 counterexamples</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Verified</span>
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>Contrast ratios</strong>
                  </td>
                  <td>Every declared token pair in dark and light</td>
                  <td className="gn-mono">4.5:1 text, 3:1 non-text</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Verified</span>
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>WCAG 2.2 AA</strong>
                  </td>
                  <td>Studio, player, and navigation surfaces</td>
                  <td className="gn-mono">Full diagnostic matrix (04d)</td>
                  <td>
                    <span className="gn-badge gn-badge--approved">Specified</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="about-more">
          <h2 id="about-more" className="gn-subtitle">
            More
          </h2>
          <div className="gn-row">
            <a href="/usher" className="gn-button">
              Usher output format (Planned)
            </a>
            <a href="/states" className="gn-button">
              System states
            </a>
            <a href="/studio/audit" className="gn-button">
              Audit log
            </a>
            <a href="/demo" className="gn-button gn-button--primary">
              Open the demo
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}

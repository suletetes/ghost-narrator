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

        {/* Section: Build status. Each row names its task id and a status that matches the code. */}
        <section className="gn-panel">
          <h2 className="gn-subtitle">Build status</h2>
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
                  <td>
                    Demo mode and review runner (sample clip only; the recorded bundle is owner step
                    T-026)
                  </td>
                  <td>
                    <span className="gn-badge gn-badge--draft">Built, not deployed</span>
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
                  <td>
                    Export deliverables and sidecar (the audio mix is not run here, see T-021)
                  </td>
                  <td>
                    <span className="gn-badge gn-badge--draft">Built, not deployed</span>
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
                  <td className="gn-mono">T-021</td>
                  <td>
                    Vision worker: keyframe analysis and Bedrock drafter, built in worker/src. Gate
                    G5 records one Bedrock test call. The end-to-end run on a clip (G1) is not
                    measured.
                  </td>
                  <td>
                    <span className="gn-badge gn-badge--draft">Built, not deployed</span>
                  </td>
                  <td className="gn-mono">Repository owner</td>
                </tr>
                <tr>
                  <td className="gn-mono">T-021</td>
                  <td>
                    Audio mix worker: Polly measurer and audio mix, built in worker/src. No Polly
                    run is recorded in evidence/.
                  </td>
                  <td>
                    <span className="gn-badge gn-badge--draft">Built, not deployed</span>
                  </td>
                  <td className="gn-mono">Repository owner</td>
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
                  <td>Randomized property-based tests</td>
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

        <section className="gn-panel" aria-labelledby="about-facts">
          <h2 id="about-facts" className="gn-subtitle">
            Sourced facts (Assumption A-23)
          </h2>
          <p>
            These are the only statistics and dates this site uses. Each is an assumption until its
            source is fetched and its retrieval date is recorded (REQ-PRD-005). No retrieval date is
            recorded yet.
          </p>
          <ul>
            <li>
              At least 2.2 billion people have a vision impairment.{" "}
              <a
                href="https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment"
                className="gn-link"
              >
                World Health Organization fact sheet
              </a>
            </li>
            <li>
              WCAG 1.2.5 audio description (prerecorded) is level AA. WCAG 1.2.7 extended audio
              description (prerecorded) is level AAA.{" "}
              <a
                href="https://www.w3.org/WAI/WCAG22/Understanding/audio-description-prerecorded.html"
                className="gn-link"
              >
                Understanding SC 1.2.5
              </a>{" "}
              and{" "}
              <a
                href="https://www.w3.org/WAI/WCAG22/Understanding/extended-audio-description-prerecorded.html"
                className="gn-link"
              >
                Understanding SC 1.2.7
              </a>
            </li>
            <li>
              Browsers have no native support for the descriptions track kind. JavaScript polyfills
              exist.{" "}
              <a href="https://www.w3.org/WAI/WCAG22/Techniques/html/H96" className="gn-link">
                W3C technique H96
              </a>
            </li>
            <li>
              The ADA Title II web rule compliance date for state and local government entities with
              a total population of 50,000 or more is 2027-04-26. The date for smaller entities is
              2028-04-26.{" "}
              <a href="https://www.ada.gov/resources/web-rule-first-steps/" className="gn-link">
                ADA.gov web rule first steps
              </a>
            </li>
            <li>
              The European Accessibility Act has applied since 2025-06-28.{" "}
              <a
                href="https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882"
                className="gn-link"
              >
                Directive (EU) 2019/882, Article 32
              </a>
            </li>
          </ul>
        </section>

        <section aria-labelledby="about-more">
          <h2 id="about-more" className="gn-subtitle">
            More
          </h2>
          <div className="gn-row">
            <a href="/usher" className="gn-button">
              Usher output format
            </a>
            <a href="/states" className="gn-button">
              System states
            </a>
            <a href="/app" className="gn-button">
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

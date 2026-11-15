import type { Metadata } from "next";

export const metadata: Metadata = { title: "Usher output format" };

const FINDINGS = `src/pages/Home.tsx:42:7
  error video-description-track
  This video has no description track or documented alternative.
  hint: Browsers do not natively support <track kind="descriptions">. Add a described version or a playback fallback.

2 findings in 2 files. Exit code 1.`;

const CLEAN = `No videos without a description track or documented alternative found.
This checks markup, not description quality.
Exit code 0.`;

const JSON_OUT = `[
  {
    "file": "src/pages/Home.tsx",
    "line": 42,
    "column": 7,
    "rule": "video-description-track",
    "severity": "error",
    "hint": "Browsers do not natively support <track kind=\\"descriptions\\">. Add a described version or a playback fallback."
  }
]`;

const USAGE = `usage: usher lint [paths...] [--json]
Exit code 2.`;

const EXIT_CODES = [
  { code: "0", meaning: "Clean run. Every video has a description track or a declared exemption." },
  { code: "1", meaning: "At least one finding with severity error." },
  { code: "2", meaning: "Usage error, invalid arguments, or a filesystem error." },
];

export default function UsherPage() {
  return (
    <div className="gn-main" style={{ maxWidth: "960px" }}>
      <a href="/about" className="gn-link">
        &larr; Back to About
      </a>
      <h1 className="gn-headline" style={{ margin: "var(--gn-space-2) 0" }}>
        Usher output format
      </h1>
      <p className="gn-lede">
        Usher is a command-line check for video elements that lack a description track.
      </p>
      <p className="gn-panel" role="note">
        <span className="gn-tag">Built</span> The Usher CLI exists and runs as the{" "}
        <span className="gn-mono">usher</span> command. The text below is the output specification,
        written by hand. It is not captured from a run, and the file names are examples.
      </p>

      <div className="gn-stack">
        <section aria-labelledby="u-findings">
          <h2 id="u-findings" className="gn-subtitle">
            Findings (exit code 1)
          </h2>
          <pre className="gn-terminal" tabIndex={0} aria-label="Example findings output">
            {FINDINGS}
          </pre>
        </section>
        <section aria-labelledby="u-clean">
          <h2 id="u-clean" className="gn-subtitle">
            Clean run (exit code 0)
          </h2>
          <pre className="gn-terminal" tabIndex={0} aria-label="Example clean output">
            {CLEAN}
          </pre>
        </section>
        <section aria-labelledby="u-json">
          <h2 id="u-json" className="gn-subtitle">
            Machine-readable output (<span className="gn-mono">--json</span>)
          </h2>
          <pre className="gn-terminal" tabIndex={0} aria-label="Example JSON output">
            {JSON_OUT}
          </pre>
        </section>
        <section aria-labelledby="u-usage">
          <h2 id="u-usage" className="gn-subtitle">
            Usage error (exit code 2)
          </h2>
          <pre className="gn-terminal" tabIndex={0} aria-label="Example usage error output">
            {USAGE}
          </pre>
        </section>
        <section aria-labelledby="u-codes">
          <h2 id="u-codes" className="gn-subtitle">
            Exit codes
          </h2>
          <div className="gn-table-container">
            <table className="gn-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Meaning</th>
                </tr>
              </thead>
              <tbody>
                {EXIT_CODES.map((e) => (
                  <tr key={e.code}>
                    <td className="gn-mono">{e.code}</td>
                    <td>{e.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <p className="gn-hint">
          Usher never says compliant, conformant or passes WCAG. It checks video tags for declared
          tracks or fallback notes. It does not judge narration content, and it never writes to
          scanned files.
        </p>
      </div>
    </div>
  );
}

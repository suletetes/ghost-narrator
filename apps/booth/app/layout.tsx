import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/newsreader/latin-400.css";
import "@fontsource/newsreader/latin-500.css";
import "./globals.css";
import { LIVE_REGION_ID } from "../src/announce";

export const metadata: Metadata = {
  title: { default: "Ghost Narrator", template: "%s : Ghost Narrator" },
  description: "A studio where a human describer approves every audio description line.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <body className="gn-body">
        <a className="gn-skip-link" href="#main-content">
          Skip to main content
        </a>
        <header className="gn-header">
          <div className="gn-header-left">
            <a href="/" className="gn-brand-group">
              <span className="gn-brand">Ghost Narrator</span>
              <span className="gn-tag">Pre-alpha</span>
            </a>
            <nav aria-label="Primary" className="gn-nav">
              <a href="/">Home</a>
              <a href="/demo">Demo</a>
              <a href="/projects">Projects</a>
              <a href="/about">About</a>
              <a href="/settings">Settings</a>
            </nav>
          </div>
          <div className="gn-header-right">
            <a href="/studio/listen" className="gn-button gn-button--ghost gn-button--sm">
              Listen
            </a>
            <a href="/settings" className="gn-button gn-button--ghost gn-button--sm">
              Settings
            </a>
            <span className="gn-kbd">Ctrl K</span>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="gn-main gn-main--full">
          {children}
        </main>
        <footer className="gn-footer">
          <div>
            <span>Ghost Narrator</span> · <span>Pre-alpha</span> · <span>MIT License</span> ·{" "}
            <span className="gn-mono">Property tests: 1,000 runs</span>
          </div>
          <div>
            <span>WCAG 1.2.5 diagnostic workflow</span> ·{" "}
            <span>No AI decision without human approval</span>
          </div>
        </footer>
        <div id={LIVE_REGION_ID} className="gn-visually-hidden" role="status" aria-live="polite" />
        <div
          id="gn-alert-region"
          className="gn-visually-hidden"
          role="alert"
          aria-live="assertive"
        />
      </body>
    </html>
  );
}

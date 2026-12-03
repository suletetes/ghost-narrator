import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/newsreader/latin-400.css";
import "@fontsource/newsreader/latin-500.css";
import "./globals.css";
import "./ui.css";
import "./studio.css";
import { LIVE_REGION_ID } from "../src/announce";
import { SiteHeader } from "./components/shell";
import { mockEnabled } from "../lib/mock";

// Every page renders per request. The CSP nonce set in proxy.ts only reaches Next.js inline scripts
// when the HTML is not prerendered at build time (BS-T02 fix).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Ghost Narrator", template: "%s : Ghost Narrator" },
  description: "A studio where a human describer approves every audio description line.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className="gn-body" suppressHydrationWarning>
        <a className="gn-skip-link" href="#main-content">
          Skip to main content
        </a>
        {mockEnabled() ? (
          <div className="gn-mock-banner" role="note">
            Mock data. Sample projects for viewing pages. Nothing here is a pipeline run, and
            nothing is saved to AWS.
          </div>
        ) : null}
        <SiteHeader />
        <main id="main-content" tabIndex={-1} className="gn-main gn-main--full">
          {children}
        </main>
        <footer className="gn-footer">
          <div>
            <span>Ghost Narrator</span> · <span>Kiroween 2026 · Frankenstein</span> ·{" "}
            <span>MIT License</span> · <span>Property tests: see core/test/properties.test.ts</span>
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

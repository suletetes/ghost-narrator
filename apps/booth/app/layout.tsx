import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/newsreader/latin-500.css";
import "./globals.css";
import { LIVE_REGION_ID } from "../src/announce";

export const metadata: Metadata = {
  title: { default: "Ghost Narrator", template: "%s | Ghost Narrator" },
  description: "A studio where a human describer approves every audio description line.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="gn-body">
        <a className="gn-skip-link" href="#main">
          Skip to main content
        </a>
        <header className="gn-header">
          <p className="gn-brand">Ghost Narrator</p>
          <nav aria-label="Primary" className="gn-nav">
            <a href="/">Home</a>
            <a href="/studio">Studio</a>
          </nav>
        </header>
        <main id="main" tabIndex={-1} className="gn-main">
          {children}
        </main>
        <footer className="gn-footer">
          <p>Pre-alpha. Every description line needs a human decision before it is exported.</p>
        </footer>
        <div id={LIVE_REGION_ID} className="gn-visually-hidden" role="status" aria-live="polite" />
      </body>
    </html>
  );
}

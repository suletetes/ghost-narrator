import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/newsreader/latin-500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ghost Narrator",
  description: "A studio where a human describer approves every audio description line.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

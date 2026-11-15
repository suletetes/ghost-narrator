// Renders each SVG in headless Chromium to docs/diagrams/preview for visual review (not committed).
import { readdirSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const svgDir = join(here, "svg");
const outDir = join(here, "preview");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const file of readdirSync(svgDir).filter((f) => f.endsWith(".svg"))) {
  const svg = readFileSync(join(svgDir, file), "utf8");
  const width = Number(/width="(\d+)"/.exec(svg)[1]);
  const height = Number(/height="(\d+)"/.exec(svg)[1]);
  await page.setViewportSize({ width, height });
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.screenshot({
    path: join(outDir, file.replace(".svg", ".png")),
    clip: { x: 0, y: 0, width, height },
  });
  console.log("previewed", file);
}
await browser.close();

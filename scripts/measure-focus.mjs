#!/usr/bin/env node
// On-demand keyboard and zoom check for the Booth. NOT part of `npm test` and not a dependency.
// Setup is the same as scripts/measure-responsive.mjs (a real browser and a running server).
//   node scripts/measure-focus.mjs --base http://localhost:3100 --out evidence/ui-responsive
// 1. Tabs through every route at 1280 px and records, for each focused element, whether a
//    focus indicator is visible (outline or box-shadow) and whether it is inside the viewport
//    once focused. Counts focus stops and checks that Tab never reaches an element that is hidden.
// 2. Reflow: WCAG 1.4.10 asks for no two-dimensional scrolling at 320 CSS px wide (400 percent
//    zoom of 1280 px) and 200 percent zoom of a 640 px window. It loads each route at a
//    320 x 256 viewport (deviceScaleFactor 4) and at 640 x 400 (deviceScaleFactor 2) and
//    records document.scrollWidth vs innerWidth.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const BASE = opt("base", "http://localhost:3100");
const OUT = opt("out", "evidence/ui-responsive");
const ROUTES = [
  "/",
  "/about",
  "/demo",
  "/projects",
  "/projects/new",
  "/projects/new/analysis",
  "/settings",
  "/states",
  "/usher",
  "/studio",
  "/studio/audit",
  "/studio/export",
  "/studio/listen",
  "/this-route-does-not-exist",
];

let chromium;
try {
  ({ chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright"));
} catch {
  console.error("playwright is not installed. See the header of scripts/measure-responsive.mjs.");
  process.exit(2);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const focus = [];
const reflow = [];

for (const route of ROUTES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + route, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  const stops = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      // The Next.js dev overlay is not part of the app.
      if (el.tagName.toLowerCase() === "nextjs-portal") return { skip: true };
      const st = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const outline = st.outlineStyle !== "none" && parseFloat(st.outlineWidth) > 0;
      const shadow = st.boxShadow !== "none";
      return {
        el: `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}"`,
        indicator: outline || shadow,
        outline: `${st.outlineStyle} ${st.outlineWidth} ${st.outlineColor}`,
        visible: r.width > 0 && r.height > 0 && st.visibility !== "hidden",
        inViewport: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
      };
    });
    if (!info) break;
    if (info.skip) continue;
    if (stops.length && stops[0].el === info.el && stops.length > 1) break;
    stops.push(info);
  }
  const noIndicator = stops.filter((s) => !s.indicator).map((s) => s.el);
  const hidden = stops.filter((s) => !s.visible || !s.inViewport).map((s) => s.el);
  focus.push({
    route,
    stops: stops.length,
    noIndicator,
    offscreenOrHidden: hidden,
    pass: stops.length > 0 && noIndicator.length === 0 && hidden.length === 0,
  });
  await ctx.close();

  for (const v of [
    { name: "400pct-of-1280", width: 320, height: 256, dpr: 4 },
    { name: "200pct-of-640", width: 320, height: 400, dpr: 2 },
  ]) {
    const c = await browser.newContext({
      viewport: { width: v.width, height: v.height },
      deviceScaleFactor: v.dpr,
    });
    const p = await c.newPage();
    await p.goto(BASE + route, { waitUntil: "networkidle" });
    await p.waitForTimeout(250);
    const m = await p.evaluate(() => ({
      innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    reflow.push({ route, zoom: v.name, ...m, pass: m.scrollWidth <= m.innerWidth });
    await c.close();
  }
}
await browser.close();

writeFileSync(
  path.join(OUT, "focus-and-zoom.json"),
  JSON.stringify({ base: BASE, generated: new Date().toISOString(), focus, reflow }, null, 1) +
    "\n",
);
const bad = [...focus.filter((f) => !f.pass), ...reflow.filter((r) => !r.pass)];
console.log(
  JSON.stringify({
    routes: ROUTES.length,
    focusStops: focus.reduce((n, f) => n + f.stops, 0),
    focusFailing: focus.filter((f) => !f.pass).length,
    reflowFailing: reflow.filter((r) => !r.pass).length,
  }),
);
for (const b of bad) console.log("FAIL", JSON.stringify(b).slice(0, 400));
process.exit(bad.length ? 1 : 0);

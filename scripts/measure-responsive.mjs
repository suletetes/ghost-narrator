#!/usr/bin/env node
// On-demand responsive measurement for the Booth. NOT part of `npm test` and not a dependency:
// it needs a real browser. Install one yourself, for example:
//   npm install --no-save playwright && npx playwright install chromium
// Then run a dev or production server and point this script at it:
//   npm run dev --workspace @ghost-narrator/booth -- -p 3100
//   node scripts/measure-responsive.mjs --base http://localhost:3100 --out evidence/ui-responsive
// Use a dev (non minified) server to surface React hydration errors with readable messages.
// Per route, state and width it records document.scrollWidth vs innerWidth, elements that
// overflow the viewport, console and page errors, and the smallest interactive target.
// Targets are only required to be >= 44 px at widths <= 1024 (coarse layouts).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const BASE = opt("base", "http://localhost:3100");
const OUT = opt("out", "evidence/ui-responsive");
const SHOTS = new Set(opt("shots", "/,/demo,/studio,/projects,/studio:mobile-inspect").split(","));
const SHOT_WIDTHS = new Set([320, 768, 1440]);
const WIDTHS = [320, 375, 768, 1024, 1280, 1440, 1920];
const MIN_TARGET = 44;
const COARSE_MAX = 1024;
const DESKTOP_MIN = 24; // WCAG 2.5.8 floor, --gn-target-min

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
  // PLAYWRIGHT_MODULE may point at a playwright install outside the repo (index.mjs path).
  ({ chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright"));
} catch {
  console.error("playwright is not installed. See the header of this script.");
  process.exit(2);
}

/** Studio states, each a function that drives the page after load. */
const clickTab = (page, name) =>
  page
    .getByRole("tab", { name })
    .click({ timeout: 2000 })
    .catch(() => {});
const STATES = {
  "reject-dialog": async (page, w) => {
    if (w <= COARSE_MAX) await clickTab(page, "Inspector");
    await page
      .getByRole("button", { name: /^Reject/ })
      .first()
      .click();
    await page.getByRole("dialog").waitFor({ timeout: 3000 });
  },
  "approve-all-dialog": async (page) => {
    await page.getByRole("button", { name: /^Approve all/ }).click();
    await page.getByRole("dialog").waitFor({ timeout: 3000 });
  },
  "command-menu": async (page) => {
    await page.keyboard.press("Control+k");
    await page.getByRole("dialog").waitFor({ timeout: 3000 });
  },
  "pane-cues": async (page, w) => {
    if (w <= COARSE_MAX) await clickTab(page, "Cues");
  },
  "pane-player": async (page, w) => {
    if (w <= COARSE_MAX) await clickTab(page, "Player");
  },
  "pane-inspect": async (page, w) => {
    if (w <= COARSE_MAX) await clickTab(page, "Inspector");
  },
  "mid-edit": async (page, w) => {
    if (w <= COARSE_MAX) await clickTab(page, "Inspector");
    await page.getByRole("button", { name: /^Edit/ }).first().click();
    await page.locator("textarea").first().waitFor({ timeout: 3000 });
  },
  "keyboard-map": async (page) => {
    await page.getByRole("button", { name: /^Keys/ }).click();
    await page.getByRole("dialog").waitFor({ timeout: 3000 });
  },
};
const STATE_ROUTE = "/studio";

/** Runs inside the page. */
function measure(minTarget) {
  const de = document.documentElement;
  const vw = window.innerWidth;
  const inScroller = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX !== "visible" && a.getBoundingClientRect().right <= vw + 1) return true;
    }
    return false;
  };
  const label = (el) =>
    `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${
      typeof el.className === "string" && el.className
        ? "." + el.className.split(" ").slice(0, 2).join(".")
        : ""
    } "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}"`;
  const overflowing = [];
  for (const el of document.body.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const st = getComputedStyle(el);
    if (st.visibility === "hidden" || st.position === "fixed") continue;
    if ((r.right > vw + 1 || r.left < -1) && !inScroller(el)) {
      overflowing.push(`${label(el)} left=${Math.round(r.left)} right=${Math.round(r.right)}`);
    }
  }
  // Clipped text: a box whose content is wider/taller than the box while overflow is hidden.
  const clipped = [];
  for (const el of document.body.querySelectorAll("button,a,label,h1,h2,h3,span,p,li")) {
    const st = getComputedStyle(el);
    if (st.visibility === "hidden" || st.display === "inline" || el.clientWidth <= 1) continue;
    if (
      st.overflowX === "hidden" &&
      el.scrollWidth > el.clientWidth + 1 &&
      st.textOverflow !== "ellipsis"
    ) {
      clipped.push(`${label(el)} scrollWidth=${el.scrollWidth} clientWidth=${el.clientWidth}`);
    }
  }
  const targets = [];
  const sel =
    "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=option],[role=tab],[role=button],[role=menuitem]";
  document.querySelectorAll(sel).forEach((el) => {
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || st.visibility === "hidden") return;
    // Inline links inside running text are exempt (WCAG 2.5.8 inline exception).
    if (el.tagName === "A" && st.display === "inline") return;
    // Visually hidden inputs (for example the file input) are operated through their label.
    if (r.width <= 1 && r.height <= 1) return;
    // Skip link is off screen until focused.
    if (r.right < 0 || r.bottom < 0 || r.left > vw) return;
    let w = r.width;
    let h = r.height;
    if ((el.type === "checkbox" || el.type === "radio") && el.labels && el.labels[0]) {
      const lr = el.labels[0].getBoundingClientRect();
      w = Math.max(w, lr.width);
      h = Math.max(h, lr.height);
    }
    targets.push({ l: label(el), w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 });
  });
  const small = targets.filter((t) => t.w < minTarget || t.h < minTarget);
  const smallest = targets.reduce(
    (m, t) => (Math.min(t.w, t.h) < m.v ? { v: Math.min(t.w, t.h), l: t.l } : m),
    { v: Infinity, l: "" },
  );
  return {
    innerWidth: vw,
    scrollWidth: de.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    overflowPx: Math.max(0, de.scrollWidth - vw),
    overflowing: overflowing.slice(0, 8),
    clipped: clipped.slice(0, 8),
    targetCount: targets.length,
    smallestTarget: smallest.v === Infinity ? null : { px: smallest.v, element: smallest.l },
    smallTargets: small.slice(0, 10),
  };
}

const slug = (s) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
mkdirSync(path.join(OUT, "screenshots"), { recursive: true });
const browser = await chromium.launch();
const results = [];

async function run(route, state, w) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: 800 },
    hasTouch: w <= COARSE_MAX,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      !/favicon|Failed to load resource: the server responded with a status of 404/.test(m.text())
    )
      errors.push(m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${String(e.message).slice(0, 300)}`));
  let status = null;
  try {
    const resp = await page.goto(BASE + route, { waitUntil: "networkidle" });
    status = resp ? resp.status() : null;
    await page.waitForTimeout(250);
    if (state) await STATES[state](page, w);
    await page.waitForTimeout(150);
    const coarse = w <= COARSE_MAX;
    const m = await page.evaluate(measure, coarse ? MIN_TARGET : DESKTOP_MIN);
    const hydration = errors.filter((e) => /hydrat|#418|#423|#425/i.test(e));
    const row = {
      route,
      state: state ?? "default",
      width: w,
      status,
      ...m,
      coarse,
      errors,
      hydrationErrors: hydration.length,
    };
    row.pass =
      m.overflowPx === 0 &&
      m.overflowing.length === 0 &&
      m.clipped.length === 0 &&
      errors.length === 0 &&
      m.smallTargets.length === 0;
    results.push(row);
    const shotKey = state ? `${route}:${state}` : route;
    if (
      SHOT_WIDTHS.has(w) &&
      (SHOTS.has(shotKey) || (SHOTS.has(`${route}:mobile-inspect`) && state === "pane-inspect"))
    ) {
      await page.screenshot({
        path: path.join(OUT, "screenshots", `${slug(route)}${state ? "-" + state : ""}-${w}.png`),
      });
    }
  } catch (e) {
    results.push({
      route,
      state: state ?? "default",
      width: w,
      status,
      pass: false,
      errors: [String(e.message).slice(0, 300)],
    });
  }
  await ctx.close();
}

for (const w of WIDTHS) {
  for (const r of ROUTES) await run(r, null, w);
  for (const s of Object.keys(STATES)) await run(STATE_ROUTE, s, w);
}
await browser.close();

const failing = results.filter((r) => !r.pass);
const summary = {
  base: BASE,
  generated: new Date().toISOString(),
  widths: WIDTHS,
  minTargetPx: MIN_TARGET,
  targetRuleAppliesAtOrBelowPx: COARSE_MAX,
  runs: results.length,
  failing: failing.length,
  hydrationErrors: results.reduce((n, r) => n + (r.hydrationErrors ?? 0), 0),
};
writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ summary, results }, null, 1) + "\n");

const rows = [];
const keys = [...new Set(results.map((r) => `${r.route}|${r.state}`))];
rows.push(`| Route | State | ${WIDTHS.map((w) => w + " px").join(" | ")} |`);
rows.push(`| --- | --- | ${WIDTHS.map(() => "---").join(" | ")} |`);
for (const k of keys) {
  const [route, state] = k.split("|");
  const cells = WIDTHS.map((w) => {
    const r = results.find((x) => x.route === route && x.state === state && x.width === w);
    if (!r) return "n/a";
    const t = r.smallestTarget ? `${r.smallestTarget.px}` : "-";
    return `${r.pass ? "pass" : "FAIL"} ${r.scrollWidth ?? "?"}/${r.innerWidth ?? w} min ${t}`;
  });
  rows.push(`| ${route} | ${state} | ${cells.join(" | ")} |`);
}
const md = [
  "# Responsive measurement matrix",
  "",
  `Base ${BASE}. ${summary.runs} runs, ${summary.failing} failing, ${summary.hydrationErrors} hydration errors.`,
  "Each cell: pass or FAIL, document.scrollWidth/innerWidth, smallest interactive target in px.",
  `The ${MIN_TARGET} px target rule is enforced at widths <= ${COARSE_MAX}; wider widths must meet ${DESKTOP_MIN} px.`,
  "",
  ...rows,
  "",
];
if (failing.length) {
  md.push("## Failures", "");
  for (const r of failing) {
    md.push(
      `- ${r.route} [${r.state}] ${r.width}px: ` +
        JSON.stringify({
          overflowPx: r.overflowPx,
          overflowing: r.overflowing?.slice(0, 3),
          clipped: r.clipped?.slice(0, 3),
          small: r.smallTargets?.slice(0, 4),
          errors: r.errors?.slice(0, 2),
        }),
    );
  }
  md.push("");
}
writeFileSync(path.join(OUT, "results.md"), md.join("\n"));
console.log(JSON.stringify(summary));
for (const r of failing.slice(0, 40))
  console.log(
    "FAIL",
    r.route,
    r.state,
    r.width,
    r.overflowPx,
    r.overflowing?.[0] ?? "",
    r.smallTargets?.[0]?.l ?? "",
    r.errors?.[0] ?? "",
  );
process.exit(failing.length ? 1 : 0);

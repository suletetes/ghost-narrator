#!/usr/bin/env node
// Contrast gate for ghost-narrator-ui/tokens.css.
// Parses the dark and light themes, then checks every declared foreground and
// background pair with the WCAG 2 relative luminance formula.
// Text pairs need 4.5:1. Boundaries, focus ring and graphics need 3:1.
//
// Run: npm run ui:contrast
// Print the markdown table used in DESIGN.md: node scripts/check-contrast.mjs --markdown
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const TOKENS_PATH = path.join(ROOT, "ghost-narrator-ui", "tokens.css");

export const TEXT_MIN = 4.5;
export const UI_MIN = 3;

const SURFACES_ALL = ["surface-0", "surface-1", "surface-2", "surface-3", "surface-4"];
const SURFACES_LOW = ["surface-0", "surface-1", "surface-2"];
const SURFACES_FOUR = ["surface-0", "surface-1", "surface-2", "surface-3"];

/** Pairs: fg token, bg tokens, minimum ratio, kind, note. Token names omit the --gn- prefix. */
export const PAIRS = [
  {
    fg: "text-primary",
    bgs: SURFACES_ALL,
    min: TEXT_MIN,
    kind: "text",
    note: "Body, cue text, headings",
  },
  {
    fg: "text-secondary",
    bgs: SURFACES_ALL,
    min: TEXT_MIN,
    kind: "text",
    note: "Help text, metadata",
  },
  {
    fg: "text-tertiary",
    bgs: SURFACES_LOW,
    min: TEXT_MIN,
    kind: "text",
    note: "Dense timestamps, placeholders. Surfaces 0 to 2 only",
  },
  {
    fg: "accent-text",
    bgs: SURFACES_FOUR,
    min: TEXT_MIN,
    kind: "text",
    note: "Links, current-step text",
  },
  {
    fg: "on-accent",
    bgs: ["accent", "accent-hover", "accent-active"],
    min: TEXT_MIN,
    kind: "text",
    note: "Label on the primary button",
  },
  {
    fg: "success",
    bgs: ["success-bg", ...SURFACES_LOW],
    min: TEXT_MIN,
    kind: "text",
    note: "Approved text",
  },
  {
    fg: "danger",
    bgs: ["danger-bg", ...SURFACES_LOW],
    min: TEXT_MIN,
    kind: "text",
    note: "Rejected, error text",
  },
  {
    fg: "info",
    bgs: ["info-bg", ...SURFACES_LOW],
    min: TEXT_MIN,
    kind: "text",
    note: "Information text",
  },
  {
    fg: "extended",
    bgs: ["extended-bg", ...SURFACES_LOW],
    min: TEXT_MIN,
    kind: "text",
    note: "Extended pause text",
  },
  {
    fg: "border-strong",
    bgs: SURFACES_FOUR,
    min: UI_MIN,
    kind: "boundary",
    note: "Input and control boundary",
  },
  {
    fg: "focus-color",
    bgs: SURFACES_ALL,
    min: UI_MIN,
    kind: "focus",
    note: "Focus ring (2px, 2px offset)",
  },
  {
    fg: "accent",
    bgs: SURFACES_LOW,
    min: UI_MIN,
    kind: "boundary",
    note: "Primary button fill against the page",
  },
  {
    fg: "playhead",
    bgs: ["surface-0", "surface-1"],
    min: UI_MIN,
    kind: "graphic",
    note: "Timeline playhead",
  },
  {
    fg: "lane-speech",
    bgs: ["surface-1", "surface-2"],
    min: UI_MIN,
    kind: "graphic",
    note: "Speech lane pattern",
  },
  {
    fg: "lane-readaloud",
    bgs: ["surface-1", "surface-2"],
    min: UI_MIN,
    kind: "graphic",
    note: "Read-aloud lane pattern",
  },
  {
    fg: "lane-cue",
    bgs: ["surface-1", "surface-2"],
    min: UI_MIN,
    kind: "graphic",
    note: "Cue lane fill",
  },
  {
    fg: "lane-pause",
    bgs: ["surface-1", "surface-2"],
    min: UI_MIN,
    kind: "graphic",
    note: "Pause lane pattern",
  },
];

/** Color tokens that are deliberately not in a pair, with the reason. */
export const EXEMPT = {
  "surface-0": "Background in pairs",
  "surface-1": "Background in pairs",
  "surface-2": "Background in pairs",
  "surface-3": "Background in pairs",
  "surface-4": "Background in pairs",
  "accent-hover": "Background in the on-accent pair",
  "accent-active": "Background in the on-accent pair",
  "success-bg": "Background in pairs",
  "danger-bg": "Background in pairs",
  "info-bg": "Background in pairs",
  "extended-bg": "Background in pairs",
  border: "Decorative hairline, never the only boundary of a control",
  "text-disabled": "Disabled controls are exempt and always have a reason in text",
};

// ---------- CSS parsing ----------

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Split text into top-level `selector { body }` rules, keeping nested bodies intact. */
function topLevelRules(css) {
  const rules = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open === -1) break;
    const selector = css.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    rules.push({ selector, body: css.slice(open + 1, j - 1) });
    i = j;
  }
  return rules;
}

function declarations(body) {
  const out = {};
  for (const m of body.matchAll(/--gn-([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    out[m[1]] = m[2].trim();
  }
  return out;
}

const norm = (s) => s.replace(/\s+/g, " ").trim();

/**
 * Returns { dark, light, lightMedia } maps of token name to raw value.
 * dark is the first rule `:root, :root[data-theme="dark"]` plus nothing else.
 */
export function parseThemes(css) {
  const rules = topLevelRules(stripComments(css));
  let dark = null;
  let lightExplicit = null;
  let lightMedia = null;
  for (const r of rules) {
    const sel = norm(r.selector);
    if (sel === ':root, :root[data-theme="dark"]') dark = declarations(r.body);
    else if (sel === ':root[data-theme="light"]') lightExplicit = declarations(r.body);
    else if (sel === "@media (prefers-color-scheme: light)") {
      for (const inner of topLevelRules(r.body)) {
        if (norm(inner.selector) === ':root:not([data-theme="dark"])') {
          lightMedia = declarations(inner.body);
        }
      }
    }
  }
  if (!dark) throw new Error("tokens.css: dark theme block not found");
  if (!lightExplicit) throw new Error('tokens.css: :root[data-theme="light"] block not found');
  if (!lightMedia) throw new Error("tokens.css: prefers-color-scheme light block not found");
  return { dark, light: lightExplicit, lightMedia };
}

export function resolveTheme(base, overrides) {
  return { ...base, ...overrides };
}

function resolveValue(theme, name, seen = new Set()) {
  const raw = theme[name];
  if (raw === undefined) throw new Error(`token --gn-${name} is not defined`);
  const ref = raw.match(/^var\(--gn-([a-z0-9-]+)\)$/);
  if (ref) {
    if (seen.has(name)) throw new Error(`token --gn-${name} has a reference cycle`);
    seen.add(name);
    return resolveValue(theme, ref[1], seen);
  }
  return raw;
}

export function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`not an opaque 6-digit hex color: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Truncate (not round up) to one decimal so a reported value never overstates the ratio. */
export function fmt(ratio) {
  return (Math.floor(ratio * 10) / 10).toFixed(1);
}

export function loadThemes(cssText) {
  const { dark, light, lightMedia } = parseThemes(cssText);
  return {
    dark: resolveTheme(dark, {}),
    light: resolveTheme(dark, light),
    lightMedia: resolveTheme(dark, lightMedia),
    raw: { dark, light, lightMedia },
  };
}

export function colorTokenNames(theme) {
  return Object.keys(theme).filter(
    (k) => /^#[0-9a-f]{6}$/i.test(theme[k]) || /^var\(/.test(theme[k]),
  );
}

export function computeRows(themes) {
  const rows = [];
  for (const pair of PAIRS) {
    for (const bg of pair.bgs) {
      const row = { fg: pair.fg, bg, min: pair.min, kind: pair.kind, note: pair.note };
      for (const name of ["dark", "light"]) {
        const fgHex = resolveValue(themes[name], pair.fg);
        const bgHex = resolveValue(themes[name], bg);
        row[name] = contrastRatio(fgHex, bgHex);
      }
      row.pass = row.dark >= row.min && row.light >= row.min;
      rows.push(row);
    }
  }
  return rows;
}

export function toMarkdown(rows) {
  const lines = [
    "| Foreground | Background | Kind | Minimum | Dark | Light | Result |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const r of rows) {
    lines.push(
      `| \`${r.fg}\` | \`${r.bg}\` | ${r.kind} | ${r.min.toFixed(1)} | ${fmt(r.dark)} | ${fmt(r.light)} | ${r.pass ? "Pass" : "Fail"} |`,
    );
  }
  return lines.join("\n");
}

/** Structural problems that are not ratios: undefined tokens, theme drift, uncovered tokens. */
export function structuralProblems(themes) {
  const problems = [];
  const lightKeys = Object.keys(themes.raw.light).sort().join(",");
  const mediaKeys = Object.keys(themes.raw.lightMedia).sort().join(",");
  if (lightKeys !== mediaKeys)
    problems.push("light theme and prefers-color-scheme block declare different tokens");
  for (const k of Object.keys(themes.raw.light)) {
    if (themes.raw.light[k] !== themes.raw.lightMedia[k]) {
      problems.push(`--gn-${k} differs between the light block and the media block`);
    }
  }
  const covered = new Set(Object.keys(EXEMPT));
  for (const p of PAIRS) {
    covered.add(p.fg);
    for (const b of p.bgs) covered.add(b);
  }
  for (const name of colorTokenNames(themes.dark)) {
    if (!covered.has(name))
      problems.push(`color token --gn-${name} is in no contrast pair and not exempt`);
  }
  for (const name of Object.keys(themes.raw.light)) {
    if (!(name in themes.raw.dark))
      problems.push(`--gn-${name} is in the light theme but not in the dark theme`);
  }
  return problems;
}

export function run(cssText = readFileSync(TOKENS_PATH, "utf8")) {
  const themes = loadThemes(cssText);
  const rows = computeRows(themes);
  const problems = structuralProblems(themes);
  const failures = rows.filter((r) => !r.pass);
  return { themes, rows, problems, failures };
}

function main() {
  const markdown = process.argv.includes("--markdown");
  const { rows, problems, failures } = run();
  if (markdown) {
    process.stdout.write(toMarkdown(rows) + "\n");
    return;
  }
  for (const r of rows) {
    const flag = r.pass ? "ok  " : "FAIL";
    console.log(
      `${flag} ${r.fg} on ${r.bg}: dark ${fmt(r.dark)}, light ${fmt(r.light)} (min ${r.min.toFixed(1)}, ${r.kind})`,
    );
  }
  for (const p of problems) console.error(`problem: ${p}`);
  console.log(
    `${rows.length} pairs checked, ${failures.length} failing, ${problems.length} structural problems`,
  );
  if (failures.length > 0 || problems.length > 0) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

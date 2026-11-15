// Small SVG kit for the Ghost Narrator architecture diagrams. Pure functions, no dependencies.
// Icons are drawn here as SVG paths in a 72 by 72 box, styled after the AWS architecture icon family:
// a colored rounded square with a white glyph. Edges, labels and clusters are placed from explicit
// coordinates so every diagram is reviewable in source.

export const TONE = {
  client: "#5a6b7b",
  compute: "#ed7100",
  storage: "#3f8624",
  database: "#3b48cc",
  ai: "#01a88d",
  security: "#dd344c",
  management: "#e7157b",
  github: "#24292f",
  vercel: "#000000",
  tool: "#475569",
};

export const EDGE = {
  main: { color: "#333333", dash: "" },
  async: { color: "#888888", dash: "6 5" },
  deny: { color: "#b91c1c", dash: "" },
  secure: { color: "#0f766e", dash: "" },
};

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Official AWS Architecture Icons (PNG, 128 px) live in docs/diagrams/icons. Keys map to those files.
// Aliases keep the diagram definitions short. Services without an AWS icon use a neutral one.
const ICON_FILE = {
  user: "user",
  client: "client",
  lambda: "lambda",
  bucket: "bucket",
  table: "table",
  bedrock: "bedrock",
  polly: "polly",
  role: "role",
  sts: "sts",
  budgets: "budgets",
  cfn: "cfn",
  console: "console",
  object: "object",
  github: "github",
  actions: "actions",
};
const ICON_ALIAS = {
  monitor: "client",
  brain: "bedrock",
  speech: "polly",
  shield: "role",
  key: "sts",
  coin: "budgets",
  gear: "lambda",
  film: "object",
  doc: "object",
  terminal: "console",
  vercel: "client",
  stack: "cfn",
};
const ICON_DIR = join(dirname(fileURLToPath(import.meta.url)), "icons");
const iconCache = new Map();

/** Data URI of an icon file. Embedding keeps every SVG self-contained, so it renders on any machine. */
function iconHref(key) {
  const name = ICON_FILE[key] ?? ICON_FILE[ICON_ALIAS[key]] ?? ICON_FILE.client;
  if (!iconCache.has(name)) {
    const data = readFileSync(join(ICON_DIR, `${name}.png`)).toString("base64");
    iconCache.set(name, `data:image/png;base64,${data}`);
  }
  return iconCache.get(name);
}

const ICON_SIZE = 72;
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Bounding box and anchor point of a node. Icons anchor at the icon center, cards at the card center. */
export function anchorOf(n) {
  if (n.kind === "card") return { x: n.x, y: n.y, half: { w: n.w / 2, h: n.h / 2 } };
  return { x: n.x, y: n.y - 6, half: { w: ICON_SIZE / 2, h: ICON_SIZE / 2 } };
}

/** Point where a segment from the anchor toward (tx, ty) leaves the node's box. */
function boundary(n, tx, ty) {
  const a = anchorOf(n);
  const dx = tx - a.x;
  const dy = ty - a.y;
  if (dx === 0 && dy === 0) return { x: a.x, y: a.y };
  const sx = dx === 0 ? Infinity : a.half.w / Math.abs(dx);
  const sy = dy === 0 ? Infinity : a.half.h / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: a.x + dx * s, y: a.y + dy * s };
}

function nodeSvg(id, n) {
  const tip = esc(n.tip ?? n.label.replace(/\n/g, " "));
  const lines = String(n.label).split("\n");
  const tspans = lines
    .map((line, i) => `<tspan x="${n.x}" dy="${i === 0 ? 0 : 15}">${esc(line)}</tspan>`)
    .join("");
  const focus = `tabindex="0" role="button" aria-label="${tip}"`;
  if (n.kind === "card") {
    const fill = n.fill ?? "#ffffff";
    const stroke = n.stroke ?? "#475569";
    const titleLines = String(n.label).split("\n");
    const body = titleLines
      .map(
        (line, i) =>
          `<text x="${n.x}" y="${n.y - (titleLines.length - 1) * 8 + i * 17 + 5}" font-family="Arial" font-size="${i === 0 ? 14 : 12}" font-weight="${i === 0 ? 700 : 400}" text-anchor="middle" fill="${i === 0 ? "#0f172a" : "#334155"}">${esc(line)}</text>`,
      )
      .join("");
    return `<g class="node" data-id="${id}" ${focus}><title>${tip}</title><rect x="${n.x - n.w / 2}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2"/>${body}</g>`;
  }
  const top = n.y - ICON_SIZE / 2 - 6;
  return `<g class="node" data-id="${id}" ${focus}><title>${tip}</title><image href="${iconHref(n.icon)}" x="${n.x - ICON_SIZE / 2}" y="${top}" width="${ICON_SIZE}" height="${ICON_SIZE}" preserveAspectRatio="xMidYMid meet"/><text x="${n.x}" y="${top + ICON_SIZE + 18}" font-family="Arial" font-size="13" text-anchor="middle" fill="#0f172a" stroke="#ffffff" stroke-width="4" paint-order="stroke">${tspans}</text></g>`;
}

function edgeSvg(id, e, nodes) {
  const a = nodes[e.from];
  const b = nodes[e.to];
  if (!a || !b) throw new Error(`edge ${id}: unknown node ${!a ? e.from : e.to}`);
  const ac = anchorOf(a);
  const bc = anchorOf(b);
  const p1 = boundary(a, bc.x, bc.y);
  const p2 = boundary(b, ac.x, ac.y);
  const style = EDGE[e.style ?? "main"];
  const dash = style.dash ? ` stroke-dasharray="${style.dash}"` : "";
  const mode = e.mode ?? (Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y) ? "h" : "v");
  let d;
  if (mode === "h") {
    const c = (p2.x - p1.x) / 2;
    d = `M${p1.x} ${p1.y} C${p1.x + c} ${p1.y} ${p2.x - c} ${p2.y} ${p2.x} ${p2.y}`;
  } else {
    const c = (p2.y - p1.y) / 2;
    d = `M${p1.x} ${p1.y} C${p1.x} ${p1.y + c} ${p2.x} ${p2.y - c} ${p2.x} ${p2.y}`;
  }
  const mid = { x: (p1.x + p2.x) / 2 + (e.dx ?? 0), y: (p1.y + p2.y) / 2 + (e.dy ?? 0) };
  const marker = `url(#arrow-${e.style ?? "main"})`;
  const label = e.label
    ? `<text x="${mid.x}" y="${mid.y - 6}" font-family="Arial" font-size="12" text-anchor="middle" fill="#0f172a" stroke="#ffffff" stroke-width="4" paint-order="stroke">${esc(e.label)}</text>`
    : "";
  return `<g class="edge" data-from="${e.from}" data-to="${e.to}" data-style="${e.style ?? "main"}"><path d="${d}" fill="none" stroke="${style.color}" stroke-width="2"${dash} marker-end="${marker}"><title>${esc(e.label ?? `${e.from} to ${e.to}`)}</title></path>${label}</g>`;
}

function clusterSvg(c) {
  return `<g class="cluster"><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="14" fill="#f5f9fd" stroke="#9ca3af" stroke-width="1.5" stroke-dasharray="7 5"/><text x="${c.x + 14}" y="${c.y + 22}" font-family="Arial" font-size="14" font-weight="700" fill="#334155">${esc(c.title)}</text></g>`;
}

function legend(y) {
  const items = [
    ["main", "Request or data path"],
    ["async", "Background or optional"],
    ["deny", "Refused or blocked"],
    ["secure", "Permission or trust"],
  ];
  let x = 40;
  let out = `<g class="legend" aria-label="Edge legend"><text x="${x}" y="${y + 4}" font-family="Arial" font-size="12" font-weight="700" fill="#334155">Legend</text>`;
  x += 64;
  for (const [key, text] of items) {
    const s = EDGE[key];
    const dash = s.dash ? ` stroke-dasharray="${s.dash}"` : "";
    out += `<line x1="${x}" y1="${y}" x2="${x + 36}" y2="${y}" stroke="${s.color}" stroke-width="2"${dash}/><text x="${x + 44}" y="${y + 4}" font-family="Arial" font-size="12" fill="#334155">${esc(text)}</text>`;
    x += 44 + text.length * 7 + 24;
  }
  return out + "</g>";
}

const SCRIPT = `<script><![CDATA[
(function () {
  var svg = document.currentScript.parentNode;
  function focusNode(node) {
    var id = node.getAttribute('data-id');
    var all = svg.querySelectorAll('.node, .edge');
    var clear = !node || svg.getAttribute('data-focus') === id;
    svg.setAttribute('data-focus', clear || !id ? '' : id);
    all.forEach(function (el) { el.classList.remove('dim', 'hl'); });
    if (clear || !id) return;
    var connected = {};
    connected[id] = true;
    svg.querySelectorAll('.edge').forEach(function (e) {
      var f = e.getAttribute('data-from');
      var t = e.getAttribute('data-to');
      if (f === id || t === id) { connected[f] = true; connected[t] = true; e.classList.add('hl'); }
      else { e.classList.add('dim'); }
    });
    svg.querySelectorAll('.node').forEach(function (n) {
      if (!connected[n.getAttribute('data-id')]) n.classList.add('dim');
    });
  }
  svg.querySelectorAll('.node').forEach(function (n) {
    n.addEventListener('click', function () { focusNode(n); });
    n.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); focusNode(n); }
      if (ev.key === 'Escape') { focusNode(null); }
    });
  });
  svg.addEventListener('click', function (ev) { if (ev.target === svg) focusNode(null); });
})();
]]></script>`;

const STYLE = `<style>
  .node { cursor: pointer; outline: none; }
  .node:focus-visible rect:first-child, .node:focus-visible > g > rect { stroke: #f59e0b; stroke-width: 4; }
  .node:hover rect:first-child, .node:hover > g > rect { filter: brightness(1.08); }
  .edge path { transition: opacity 0.15s; }
  .edge text { transition: opacity 0.15s; }
  .dim { opacity: 0.18; }
  .hl path { stroke-width: 3.2; }
  .cluster text { pointer-events: none; }
  @media (prefers-reduced-motion: reduce) { .edge path, .edge text, .node { transition: none; } }
</style>`;

/** Builds one complete, self-contained SVG document. */
export function diagram({
  id,
  title,
  desc,
  width,
  height,
  clusters = [],
  nodes,
  edges,
  interactive = true,
}) {
  const markers = Object.keys(EDGE)
    .map((key) => {
      const s = EDGE[key];
      return `<marker id="arrow-${key}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${s.color}"/></marker>`;
    })
    .join("");
  const body = [
    ...clusters.map(clusterSvg),
    ...Object.entries(edges).map(([eid, e]) => edgeSvg(eid, e, nodes)),
    ...Object.entries(nodes).map(([nid, n]) => nodeSvg(nid, n)),
    legend(height - 26),
  ].join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${id}-title ${id}-desc" class="diagram" data-focus="">
<title id="${id}-title">${esc(title)}</title>
<desc id="${id}-desc">${esc(desc)}</desc>
${STYLE}
<defs>${markers}</defs>
<rect width="${width}" height="${height}" fill="#ffffff"/>
<text x="${width / 2}" y="34" font-family="Arial" font-size="20" font-weight="700" text-anchor="middle" fill="#0f172a">${esc(title)}</text>
${body}
${interactive ? SCRIPT : ""}
</svg>
`;
}

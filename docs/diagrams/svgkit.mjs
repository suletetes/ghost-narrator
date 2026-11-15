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

const GLYPH = {
  user: `<circle cx="36" cy="25" r="9" fill="#fff"/><path d="M18 58 Q18 40 36 40 Q54 40 54 58 Z" fill="#fff"/>`,
  monitor: `<rect x="14" y="18" width="44" height="28" rx="3" fill="none" stroke="#fff" stroke-width="3"/><path d="M36 46 V54 M26 56 H46" stroke="#fff" stroke-width="3" fill="none"/>`,
  lambda: `<path d="M20 56 L32 18 H42 L30 44 L46 56 H38 L28 42 L24 56 Z" fill="#fff"/>`,
  bucket: `<ellipse cx="36" cy="22" rx="16" ry="5" fill="none" stroke="#fff" stroke-width="3"/><path d="M20 22 L24 52 Q36 58 48 52 L52 22" fill="none" stroke="#fff" stroke-width="3"/>`,
  table: `<ellipse cx="36" cy="20" rx="16" ry="5" fill="none" stroke="#fff" stroke-width="3"/><path d="M20 20 V52 Q36 58 52 52 V20 M20 34 Q36 40 52 34 M20 46 Q36 52 52 46" fill="none" stroke="#fff" stroke-width="3"/>`,
  brain: `<circle cx="36" cy="36" r="14" fill="none" stroke="#fff" stroke-width="3"/><circle cx="36" cy="18" r="4" fill="#fff"/><circle cx="54" cy="36" r="4" fill="#fff"/><circle cx="36" cy="54" r="4" fill="#fff"/><circle cx="18" cy="36" r="4" fill="#fff"/>`,
  speech: `<path d="M14 16 H58 V46 H34 L24 56 V46 H14 Z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M24 26 V36 M31 22 V40 M38 26 V36 M45 30 V32" stroke="#fff" stroke-width="3"/>`,
  shield: `<path d="M36 14 L56 22 V36 Q56 52 36 60 Q16 52 16 36 V22 Z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M28 36 L34 42 L46 30" fill="none" stroke="#fff" stroke-width="3"/>`,
  lock: `<rect x="24" y="34" width="24" height="20" rx="3" fill="#fff"/><path d="M28 34 V26 Q28 16 36 16 Q44 16 44 26 V34" fill="none" stroke="#fff" stroke-width="3"/>`,
  coin: `<circle cx="36" cy="36" r="20" fill="none" stroke="#fff" stroke-width="3"/><text x="36" y="46" font-family="Arial" font-size="26" font-weight="700" text-anchor="middle" fill="#fff">$</text>`,
  stack: `<rect x="18" y="18" width="36" height="9" rx="2" fill="#fff"/><rect x="18" y="31" width="36" height="9" rx="2" fill="#fff"/><rect x="18" y="44" width="36" height="9" rx="2" fill="#fff"/>`,
  box: `<path d="M36 14 L56 24 V48 L36 58 L16 48 V24 Z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M16 24 L36 34 L56 24 M36 34 V58" fill="none" stroke="#fff" stroke-width="3"/>`,
  key: `<circle cx="27" cy="36" r="8" fill="none" stroke="#fff" stroke-width="3"/><path d="M35 36 H56 M48 36 V44 M55 36 V42" fill="none" stroke="#fff" stroke-width="3"/>`,
  github: `<text x="36" y="44" font-family="Arial" font-size="22" font-weight="700" text-anchor="middle" fill="#fff">GH</text>`,
  vercel: `<path d="M36 16 L58 54 H14 Z" fill="#fff"/>`,
  terminal: `<rect x="14" y="18" width="44" height="36" rx="4" fill="none" stroke="#fff" stroke-width="3"/><text x="22" y="46" font-family="Consolas, monospace" font-size="18" fill="#fff">&gt;_</text>`,
  gear: `<circle cx="36" cy="36" r="15" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="6 4"/><circle cx="36" cy="36" r="6" fill="#fff"/>`,
  film: `<rect x="14" y="20" width="44" height="32" rx="3" fill="none" stroke="#fff" stroke-width="3"/><path d="M14 30 H58 M14 42 H58" stroke="#fff" stroke-width="2"/>`,
  doc: `<path d="M22 14 H44 L54 24 V58 H22 Z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M30 36 H46 M30 44 H46" stroke="#fff" stroke-width="3"/>`,
  mic: `<rect x="29" y="14" width="14" height="28" rx="7" fill="#fff"/><path d="M20 36 Q20 52 36 52 Q52 52 52 36 M36 52 V60" fill="none" stroke="#fff" stroke-width="3"/>`,
  chart: `<path d="M16 56 H56" stroke="#fff" stroke-width="3"/><rect x="20" y="36" width="8" height="18" fill="#fff"/><rect x="32" y="26" width="8" height="28" fill="#fff"/><rect x="44" y="18" width="8" height="36" fill="#fff"/>`,
};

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
  const tone = TONE[n.tone] ?? n.tone;
  const top = n.y - ICON_SIZE / 2 - 6;
  return `<g class="node" data-id="${id}" ${focus}><title>${tip}</title><g transform="translate(${n.x - ICON_SIZE / 2} ${top})"><rect width="${ICON_SIZE}" height="${ICON_SIZE}" rx="12" fill="${tone}"/><g>${GLYPH[n.icon] ?? GLYPH.box}</g></g><text x="${n.x}" y="${top + ICON_SIZE + 18}" font-family="Arial" font-size="13" text-anchor="middle" fill="#0f172a" stroke="#ffffff" stroke-width="4" paint-order="stroke">${tspans}</text></g>`;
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

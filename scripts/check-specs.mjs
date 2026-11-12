#!/usr/bin/env node
// Spec integrity gate. Checks REQ id definitions, references, traceability
// coverage, the area table and a few EARS hygiene rules. Run: npm run spec:check
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ID_RE = /REQ-([A-Z0-9]+)-(\d{3})/g;
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".agents",
  "dist",
  ".next",
  "cdk.out",
  "coverage",
]);
const TEXT_EXT = new Set([".md", ".ts", ".tsx", ".mjs", ".json", ".hook", ".css", ".yml", ".yaml"]);
const WEASEL = [
  /\bappropriate(ly)?\b/i,
  /\betc\.?(?=\W|$)/i,
  /\band so on\b/i,
  /\buser[- ]friendly\b/i,
  /\bas needed\b/i,
  /\bif possible\b/i,
  /\bwhere possible\b/i,
  /\bfast\b/i,
  /\bquickly\b/i,
  /\beasy\b/i,
  /\bsufficient(ly)?\b/i,
  /\breasonabl[ey]\b/i,
];

/** Extract requirement definitions: lines starting with **REQ-XXX-NNN**. */
export function parseDefinitions(markdown) {
  const defs = [];
  const lines = markdown.split(/\r?\n/);
  lines.forEach((text, i) => {
    const m = /^\*\*REQ-([A-Z0-9]+)-(\d{3})\*\*\s*(.*)$/.exec(text);
    if (m)
      defs.push({
        id: `REQ-${m[1]}-${m[2]}`,
        area: m[1],
        n: Number(m[2]),
        line: i + 1,
        body: m[3] ?? "",
      });
  });
  return defs;
}

/** Area prefixes listed in the section 0.1 table. */
export function parseAreas(markdown) {
  const areas = new Set();
  for (const line of markdown.split(/\r?\n/)) {
    const m = /^\|\s*([A-Z0-9]+)\s*\|\s*[^|]+\|\s*$/.exec(line);
    if (m && m[1] !== "Prefix") areas.add(m[1]);
  }
  return areas;
}

export function findReferences(text) {
  const refs = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((l, i) => {
    for (const m of l.matchAll(ID_RE)) refs.push({ id: m[0], line: i + 1 });
  });
  return refs;
}

/** Collapse "REQ-SCH-001 to REQ-SCH-005" style prose is not allowed, so ids are literal. */
export function checkDefinitions(defs, areas) {
  const errors = [];
  const seen = new Map();
  for (const d of defs) {
    if (seen.has(d.id))
      errors.push(`${d.id} defined twice (lines ${seen.get(d.id)} and ${d.line})`);
    else seen.set(d.id, d.line);
    if (!areas.has(d.area))
      errors.push(`${d.id} line ${d.line}: area ${d.area} is not in the area table`);
  }
  const byArea = new Map();
  for (const d of defs) {
    const list = byArea.get(d.area) ?? [];
    list.push(d.n);
    byArea.set(d.area, list);
  }
  for (const [area, nums] of byArea) {
    const sorted = [...new Set(nums)].sort((a, b) => a - b);
    sorted.forEach((n, idx) => {
      if (n !== idx + 1)
        errors.push(
          `area ${area}: ids are not contiguous from 001 (expected ${idx + 1}, found ${n})`,
        );
    });
  }
  for (const area of areas) {
    if (!byArea.has(area)) errors.push(`area ${area} is in the table but has no requirements`);
  }
  return errors;
}

/** One obligation per requirement and no weasel words. */
export function checkEars(defs) {
  const errors = [];
  for (const d of defs) {
    const keywords = d.body.match(/\b(SHALL NOT|SHALL|SHOULD NOT|SHOULD|MAY)\b/g) ?? [];
    if (keywords.length === 0) errors.push(`${d.id} line ${d.line}: no SHALL, SHOULD or MAY`);
    for (const w of WEASEL) {
      const m = w.exec(d.body);
      if (m) errors.push(`${d.id} line ${d.line}: weasel word "${m[0]}"`);
    }
  }
  return errors;
}

/**
 * One obligation per requirement. A requirement with more than one SHALL or
 * SHALL NOT must be split (new ids, never renumbered) or listed in the
 * compound allowlist with a rationale. A stale allowlist entry is an error.
 */
export function checkCompound(defs, allowlist) {
  const errors = [];
  const byId = new Map(defs.map((d) => [d.id, d]));
  for (const d of defs) {
    const count = (d.body.match(/\b(?:SHALL NOT|SHALL)\b/g) ?? []).length;
    if (count > 1 && !allowlist[d.id])
      errors.push(
        `${d.id} line ${d.line}: ${count} SHALL clauses; split it into new ids or add it to compound-allowlist.json with a rationale`,
      );
  }
  for (const [id, why] of Object.entries(allowlist)) {
    const d = byId.get(id);
    if (!d) errors.push(`compound-allowlist.json: ${id} is not a defined requirement`);
    else if ((d.body.match(/\b(?:SHALL NOT|SHALL)\b/g) ?? []).length < 2)
      errors.push(`compound-allowlist.json: ${id} is no longer compound; remove it`);
    if (typeof why !== "string" || why.trim().length < 20)
      errors.push(`compound-allowlist.json: ${id} needs a rationale of at least 20 characters`);
  }
  return errors;
}

/** Every defined id must appear in the traceability table. */
export function checkTraceability(defs, traceText) {
  const errors = [];
  const rows = traceText.split(/\r?\n/).filter((l) => l.startsWith("|") && /REQ-/.test(l));
  const covered = new Set();
  for (const row of rows) {
    for (const m of row.matchAll(ID_RE)) covered.add(m[0]);
    const cells = row.split("|").map((c) => c.trim());
    // cells: "", ids, tasks, code, test, status, ""
    if (cells.length >= 7) {
      if (!/\bT-\d+|\b(PC|BS|UC|PM)-T\d+/.test(cells[2] ?? ""))
        errors.push(`traceability row has no task id: ${(cells[1] ?? "").slice(0, 40)}`);
      if (!(cells[3] ?? "").trim())
        errors.push(`traceability row has no planned code: ${(cells[1] ?? "").slice(0, 40)}`);
      if (!(cells[4] ?? "").trim())
        errors.push(`traceability row has no planned test: ${(cells[1] ?? "").slice(0, 40)}`);
    }
  }
  for (const d of defs) if (!covered.has(d.id)) errors.push(`${d.id} is not in traceability.md`);
  return errors;
}

function* walk(dir, root) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) yield* walk(full, root);
    else if (TEXT_EXT.has(path.extname(name)) && name !== "package-lock.json") yield full;
  }
}

/** Decision ids D-NNN are defined only in the umbrella design decisions table. */
export function parseDecisions(markdown) {
  const ids = new Set();
  for (const line of markdown.split(/\r?\n/)) {
    const m = /^\|\s*(D-\d{3})\s*\|/.exec(line);
    if (m) ids.add(m[1]);
  }
  return ids;
}

export function findDecisionRefs(text) {
  const refs = [];
  text.split(/\r?\n/).forEach((l, i) => {
    for (const m of l.matchAll(/(?<![A-Za-z])D-\d{3}\b/g)) refs.push({ id: m[0], line: i + 1 });
  });
  return refs;
}

const TASK_HEAD = /^#{2,3}\s+((?:PC|BS|UC|PM)-T\d+|T-\d+)\b/;

/** Expand "REQ-X-001 to REQ-X-004" ranges and list literal ids. */
export function expandReqs(text) {
  const ids = new Set(text.match(/REQ-[A-Z0-9]+-\d{3}/g) ?? []);
  for (const m of text.matchAll(/REQ-([A-Z0-9]+)-(\d{3}) to REQ-\1-(\d{3})/g)) {
    for (let i = Number(m[2]); i <= Number(m[3]); i++)
      ids.add(`REQ-${m[1]}-${String(i).padStart(3, "0")}`);
  }
  return ids;
}

/** Parse task headings and their Depends on lists from one tasks.md. */
export function parseTasks(markdown) {
  const tasks = [];
  let current = null;
  markdown.split(/\r?\n/).forEach((line, i) => {
    const h = TASK_HEAD.exec(line);
    if (h) {
      current = { id: h[1], line: i + 1, deps: [] };
      tasks.push(current);
      return;
    }
    const r = /^- \*\*REQ:\*\*\s*(.*)$/.exec(line);
    if (r && current) current.reqs = expandReqs(r[1] ?? "");
    const f = /^- \*\*Files:\*\*\s*(.*)$/.exec(line);
    if (f && current) current.files = f[1] ?? "";
    const v = /^- \*\*Verify:\*\*\s*(.*)$/.exec(line);
    if (v && current) current.verify = v[1] ?? "";
    const d = /^- \*\*Depends on:\*\*\s*(.*)$/.exec(line);
    if (d && current) {
      current.deps = (d[1] ?? "").match(/(?:PC|BS|UC|PM)-T\d+|T-\d+/g) ?? [];
      current.hasDepends = true;
    }
  });
  return tasks;
}

/** Task ids unique, dependencies defined, same-file dependencies listed earlier, no cycles. */
export function checkTaskGraph(files) {
  const errors = [];
  const where = new Map();
  for (const [file, tasks] of files) {
    for (const t of tasks) {
      if (where.has(t.id))
        errors.push(`${file}:${t.line}: task ${t.id} also defined in ${where.get(t.id).file}`);
      else where.set(t.id, { file, line: t.line });
      if (!t.hasDepends) errors.push(`${file}:${t.line}: task ${t.id} has no Depends on line`);
    }
  }
  for (const [file, tasks] of files) {
    for (const t of tasks) {
      for (const dep of t.deps) {
        const w = where.get(dep);
        if (!w) errors.push(`${file}:${t.line}: ${t.id} depends on unknown task ${dep}`);
        else if (dep === t.id) errors.push(`${file}:${t.line}: ${t.id} depends on itself`);
        else if (w.file === file && w.line > t.line)
          errors.push(`${file}:${t.line}: ${t.id} depends on ${dep}, which is listed later`);
      }
    }
  }
  const deps = new Map();
  for (const [, tasks] of files) for (const t of tasks) deps.set(t.id, t.deps);
  const state = new Map();
  const visit = (id, stack) => {
    if (state.get(id) === 2 || !deps.has(id)) return;
    if (state.get(id) === 1) {
      errors.push(`dependency cycle: ${[...stack, id].join(" -> ")}`);
      return;
    }
    state.set(id, 1);
    for (const d of deps.get(id)) visit(d, [...stack, id]);
    state.set(id, 2);
  };
  for (const id of deps.keys()) visit(id, []);
  return errors;
}

/**
 * Every `npm run <script>` in a Verify line must exist in package.json, or be
 * added by the Files line of a task that the verifying task depends on.
 */
export function checkVerifyScripts(files, pkgScripts) {
  const errors = [];
  const byId = new Map();
  for (const [, tasks] of files) for (const t of tasks) byId.set(t.id, t);
  const closure = (id, seen = new Set()) => {
    for (const d of byId.get(id)?.deps ?? []) {
      if (!seen.has(d)) {
        seen.add(d);
        closure(d, seen);
      }
    }
    return seen;
  };
  for (const [file, tasks] of files) {
    for (const t of tasks) {
      if (t.verify === undefined) {
        errors.push(`${file}:${t.line}: task ${t.id} has no Verify line`);
        continue;
      }
      const used = [...t.verify.matchAll(/npm run ([a-z][\w:-]*)/g)].map((m) => m[1]);
      if (used.length === 0) continue;
      const owners = [t.id, ...closure(t.id)];
      for (const name of used) {
        if (name in pkgScripts) continue;
        const made = owners.some((o) =>
          new RegExp("script `" + name + "`").test(byId.get(o)?.files ?? ""),
        );
        if (!made)
          errors.push(
            `${file}:${t.line}: ${t.id} verifies with npm run ${name}, which no dependency creates`,
          );
      }
    }
  }
  return errors;
}

/** The mermaid graph in the umbrella tasks.md must show exactly the Depends on edges. */
export function checkTaskGraphDiagram(markdown, tasks) {
  const errors = [];
  const norm = (x) => {
    let m = /^T(\d{3})$/.exec(x);
    if (m) return "T-" + m[1];
    m = /^(PC|BS|UC|PM)(\d+)$/.exec(x);
    return m ? `${m[1]}-T${String(m[2]).padStart(2, "0")}` : x;
  };
  const got = new Set();
  for (const m of markdown.matchAll(/^\s*(\w+)(?:\[[^\]]*\])?\s*-->\s*(\w+)/gm))
    got.add(`${norm(m[1])}>${norm(m[2])}`);
  const want = new Set();
  for (const t of tasks) for (const d of t.deps) want.add(`${d}>${t.id}`);
  for (const e of want)
    if (!got.has(e)) errors.push(`task diagram is missing edge ${e.replace(">", " -> ")}`);
  for (const e of got)
    if (!want.has(e))
      errors.push(`task diagram has edge ${e.replace(">", " -> ")} with no Depends on line`);
  return errors;
}

/** Map type name to a whitespace and comment free form of its declaration. */
export function normalizeDecls(source) {
  const text = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\bexport\s+/g, "");
  const starts = [...text.matchAll(/\b(?:interface|type)\s+(\w+)/g)];
  const out = new Map();
  starts.forEach((m, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].index : text.length;
    const body = text
      .slice(m.index, end)
      .replace(/\s+/g, "")
      .replace(/[;,]+(?=[}\]])/g, "")
      .replace(/;/g, ",")
      .replace(/[;,]+$/, "");
    out.set(m[1], body);
  });
  return out;
}

/** The TypeScript block in design.md section 3 must match core/src/index.ts. */
export function checkContracts(designText, coreText) {
  const errors = [];
  const section = /## 3\. Data contracts[\s\S]*?```ts\n([\s\S]*?)```/.exec(designText);
  if (!section) return ["design.md has no ts block in section 3"];
  const design = normalizeDecls(section[1] ?? "");
  const core = normalizeDecls(coreText);
  for (const [name, body] of core) {
    if (!design.has(name))
      errors.push(`design.md section 3 lacks type ${name} from core/src/index.ts`);
    else if (design.get(name) !== body)
      errors.push(`type ${name} differs between design.md section 3 and core/src/index.ts`);
  }
  for (const name of design.keys())
    if (!core.has(name))
      errors.push(`design.md section 3 lists ${name}, which core/src/index.ts does not export`);
  return errors;
}

export const CLAIM =
  "No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.";
export const PITCH =
  "A studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line so it never collides with speech, other cues, or title cards read aloud.";

/** The honest claim and the pitch sentence must be word for word identical wherever they appear. */
export function checkClaim(files) {
  const errors = [];
  const norm = (t) => t.replace(/\s+/g, " ");
  for (const [rel, text] of files) {
    const flat = norm(text);
    if (rel === "package.json") {
      const d = JSON.parse(text).description;
      if (d !== PITCH.replace(/^A studio/, "A studio"))
        errors.push(`${rel}: description is not the pitch sentence`);
      continue;
    }
    if (/^>\s*No description is\b/m.test(text) && !flat.includes("> " + CLAIM)) {
      errors.push(`${rel}: honest claim differs from requirements.md section 0`);
    }
    const pitch = /(?:^|\s)(?:Ghost Narrator is a|A) studio where AI drafts[^\n]*/.exec(text);
    if (pitch) {
      const sentence = norm(pitch[0].trim()).replace(/^Ghost Narrator is a studio/, "A studio");
      const first = sentence.split(/(?<=read aloud\.)/)[0];
      if (first !== PITCH) errors.push(`${rel}: one-sentence pitch differs from README.md`);
    }
    if (/talks over the actors|never talks over/i.test(text) && !rel.startsWith("docs/strategy/")) {
      errors.push(`${rel}: "talks over the actors" is a claim the silent-film demo cannot support`);
    }
  }
  return errors;
}

/** Property rows must be identical in both designs, cite REQ ids, and match the plain lists elsewhere. */
export function checkProperties(designs, lists) {
  const errors = [];
  const rows = (t) =>
    t
      .split(/\r?\n/)
      .map((l) => /^\| (P\d+) \| ([^|]+) \| ([^|]+) \|/.exec(l))
      .filter(Boolean)
      .map((m) => ({
        id: m[1],
        name: m[2].trim(),
        reqs: m[3].match(/REQ-[A-Z0-9]+-\d{3}/g) ?? [],
      }));
  const [first, ...rest] = designs.map(([rel, t]) => [rel, rows(t)]);
  if (!first || first[1].length !== 10)
    return [`${first?.[0] ?? "design"}: expected ten property rows`];
  for (const r of first[1])
    if (r.reqs.length === 0) errors.push(`${first[0]}: ${r.id} cites no REQ id`);
  for (const [rel, rs] of rest) {
    if (JSON.stringify(rs) !== JSON.stringify(first[1]))
      errors.push(`${rel}: property table differs from ${first[0]}`);
  }
  for (const [rel, text] of lists) {
    const items = [...text.matchAll(/^(\d+)\. (.+?) \((REQ-[^)]*)\)\s*$/gm)].map((m) => ({
      n: Number(m[1]),
      name: m[2],
      reqs: m[3].match(/REQ-[A-Z0-9]+-\d{3}/g) ?? [],
    }));
    if (items.length !== 10) {
      errors.push(`${rel}: expected ten numbered properties with REQ ids, found ${items.length}`);
      continue;
    }
    items.forEach((it, i) => {
      const want = first[1][i];
      if (it.name !== want.name)
        errors.push(`${rel}: property ${i + 1} wording differs from ${first[0]}`);
      else if (it.reqs.join() !== want.reqs.join())
        errors.push(`${rel}: property ${i + 1} REQ ids differ from ${first[0]}`);
    });
  }
  return errors;
}

export function parseErrorCodes(designText) {
  const codes = new Set();
  for (const line of designText.split(/\r?\n/)) {
    const m = /^\| `(E_[A-Z_]+)` \|/.exec(line);
    if (m) codes.add(m[1]);
  }
  return codes;
}

export function findErrorCodeRefs(text) {
  const refs = [];
  text.split(/\r?\n/).forEach((l, i) => {
    for (const m of l.matchAll(/\bE_[A-Z]+(?:_[A-Z]+)*\b(?!_)(?!\*)/g))
      refs.push({ id: m[0], line: i + 1 });
  });
  return refs;
}

const STATES = ["draft", "approved", "rejected", "extended"];

/** The lifecycle table and the state diagram in design.md must list the same transitions. */
export function checkLifecycle(designText) {
  const errors = [];
  const table = new Set();
  const diagram = new Set();
  for (const line of designText.split(/\r?\n/)) {
    const cells = line.split("|").map((c) => c.trim());
    if (line.startsWith("|") && cells.length >= 8 && STATES.includes(cells[2] ?? "")) {
      table.add(`${cells[1]}>${cells[2]}`);
    }
    const m = /^\s*(\[\*\]|\w+)\s*-->\s*(\w+)\s*(?::|$)/.exec(line);
    if (m && STATES.includes(m[2] ?? ""))
      diagram.add(`${m[1] === "[*]" ? "(none)" : m[1]}>${m[2]}`);
  }
  if (table.size === 0) errors.push("no lifecycle transitions found in design.md");
  for (const t of table)
    if (!diagram.has(t))
      errors.push(`lifecycle table has ${t.replace(">", " -> ")} but the diagram does not`);
  for (const t of diagram)
    if (!table.has(t))
      errors.push(`lifecycle diagram has ${t.replace(">", " -> ")} but the table does not`);
  return errors;
}

/** A task named in a traceability row must list that requirement in its own REQ line. */
export function checkTaskReqs(traceText, files) {
  const errors = [];
  const byId = new Map();
  for (const [, tasks] of files) for (const t of tasks) byId.set(t.id, t);
  for (const row of traceText.split(/\r?\n/).filter((l) => l.startsWith("|") && /REQ-/.test(l))) {
    const cells = row.split("|").map((c) => c.trim());
    const ids = cells[1]?.match(/REQ-[A-Z0-9]+-\d{3}/g) ?? [];
    for (const task of cells[2]?.match(/(?:PC|BS|UC|PM)-T\d+|T-\d+/g) ?? []) {
      const t = byId.get(task);
      if (!t) continue;
      for (const id of ids)
        if (!t.reqs?.has(id))
          errors.push(`${task} has no ${id} in its REQ line, but traceability maps it there`);
    }
  }
  return errors;
}

/** Task ids cited in the traceability table must exist. */
export function checkTraceTasks(traceText, taskIds) {
  const errors = [];
  for (const row of traceText.split(/\r?\n/).filter((l) => l.startsWith("|") && /REQ-/.test(l))) {
    const cells = row.split("|").map((c) => c.trim());
    for (const id of (cells[2] ?? "").match(/(?:PC|BS|UC|PM)-T\d+|T-\d+/g) ?? []) {
      if (!taskIds.has(id)) errors.push(`traceability row cites unknown task ${id}`);
    }
  }
  return errors;
}

export function checkRepo(root) {
  const errors = [];
  const reqPath = path.join(root, ".kiro/specs/ghost-narrator/requirements.md");
  const designPath = path.join(root, ".kiro/specs/ghost-narrator/design.md");
  const tracePath = path.join(root, ".kiro/specs/ghost-narrator/traceability.md");
  if (!existsSync(reqPath)) return [`missing ${reqPath}`];
  const reqText = readFileSync(reqPath, "utf8");
  const defs = parseDefinitions(reqText);
  const areas = parseAreas(reqText);
  errors.push(...checkDefinitions(defs, areas).map((e) => `requirements.md: ${e}`));
  errors.push(...checkEars(defs).map((e) => `requirements.md: ${e}`));
  const allowPath = path.join(root, ".kiro/specs/ghost-narrator/compound-allowlist.json");
  const allowlist = existsSync(allowPath) ? JSON.parse(readFileSync(allowPath, "utf8")) : {};
  errors.push(...checkCompound(defs, allowlist).map((e) => `requirements.md: ${e}`));
  if (existsSync(tracePath)) {
    errors.push(
      ...checkTraceability(defs, readFileSync(tracePath, "utf8")).map(
        (e) => `traceability.md: ${e}`,
      ),
    );
  } else errors.push("traceability.md is missing");

  const specsDir = path.join(root, ".kiro/specs");
  const taskFiles = existsSync(specsDir)
    ? readdirSync(specsDir)
        .map((n) => path.join(specsDir, n, "tasks.md"))
        .filter((f) => existsSync(f))
        .map((f) => [
          path.relative(root, f).split(path.sep).join("/"),
          parseTasks(readFileSync(f, "utf8")),
        ])
    : [];
  errors.push(...checkTaskGraph(taskFiles));
  const umbrella = taskFiles.find(([f]) => f === ".kiro/specs/ghost-narrator/tasks.md");
  if (umbrella) {
    const text = readFileSync(path.join(root, umbrella[0]), "utf8");
    errors.push(...checkTaskGraphDiagram(text, umbrella[1]).map((e) => `${umbrella[0]}: ${e}`));
  }
  const corePath = path.join(root, "core/src/index.ts");
  if (existsSync(designPath) && existsSync(corePath)) {
    errors.push(
      ...checkContracts(readFileSync(designPath, "utf8"), readFileSync(corePath, "utf8")).map(
        (e) => `design.md: ${e}`,
      ),
    );
  }
  const read = (rel) =>
    existsSync(path.join(root, rel)) ? readFileSync(path.join(root, rel), "utf8") : null;
  const claimFiles = [
    "README.md",
    "package.json",
    "docs/ARCHITECTURE.md",
    "ghost-narrator-ui/ui.md",
    ".kiro/steering/product.md",
    ".kiro/specs/ghost-narrator/requirements.md",
    ".kiro/specs/ghost-narrator/design.md",
  ]
    .map((rel) => [rel, read(rel)])
    .filter(([, t]) => t !== null);
  if (claimFiles.length) errors.push(...checkClaim(claimFiles));
  const designs = [
    ".kiro/specs/ghost-narrator/design.md",
    ".kiro/specs/projectionist-core/design.md",
  ]
    .map((rel) => [rel, read(rel)])
    .filter(([, t]) => t !== null);
  if (designs.length === 2) {
    const lists = ["docs/TESTING.md", ".kiro/steering/testing.md"]
      .map((rel) => [rel, read(rel)])
      .filter(([, t]) => t !== null);
    errors.push(...checkProperties(designs, lists));
  }
  const pkgPath = path.join(root, "package.json");
  const rootPkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, "utf8")) : {};
  errors.push(...checkVerifyScripts(taskFiles, rootPkg.scripts ?? {}));
  if (existsSync(tracePath)) {
    const ids = new Set(taskFiles.flatMap(([, ts]) => ts.map((t) => t.id)));
    errors.push(
      ...checkTaskReqs(readFileSync(tracePath, "utf8"), taskFiles).map(
        (e) => `traceability.md: ${e}`,
      ),
      ...checkTraceTasks(readFileSync(tracePath, "utf8"), ids).map((e) => `traceability.md: ${e}`),
    );
  }

  const defined = new Set(defs.map((d) => d.id));
  const errorCodes = existsSync(designPath)
    ? parseErrorCodes(readFileSync(designPath, "utf8"))
    : new Set();
  if (existsSync(designPath)) {
    errors.push(...checkLifecycle(readFileSync(designPath, "utf8")).map((e) => `design.md: ${e}`));
  }
  const decisions = existsSync(designPath)
    ? parseDecisions(readFileSync(designPath, "utf8"))
    : new Set();
  for (const file of walk(root, root)) {
    const rel = path.relative(root, file).split(path.sep).join("/");
    if (rel === "scripts/check-specs.test.ts" || rel === "scripts/check-specs.mjs") continue;
    const text = readFileSync(file, "utf8");
    for (const r of findReferences(text)) {
      if (!defined.has(r.id))
        errors.push(`${rel}:${r.line}: ${r.id} is not defined in requirements.md`);
    }
    if (rel.endsWith(".md") && !rel.startsWith("docs/strategy/") && rel !== "kiroween.md") {
      for (const r of findDecisionRefs(text)) {
        if (!decisions.has(r.id))
          errors.push(`${rel}:${r.line}: ${r.id} is not in the design.md decisions table`);
      }
    }
    if (rel.endsWith(".md") && !rel.startsWith("docs/strategy/") && rel !== "kiroween.md") {
      for (const r of findErrorCodeRefs(text)) {
        if (errorCodes.size && !errorCodes.has(r.id))
          errors.push(`${rel}:${r.line}: ${r.id} is not in the error taxonomy`);
      }
    }
    // Focused specs must not define ids.
    if (rel.startsWith(".kiro/specs/") && rel !== ".kiro/specs/ghost-narrator/requirements.md") {
      text.split(/\r?\n/).forEach((l, i) => {
        if (/^\*\*REQ-[A-Z0-9]+-\d{3}\*\*/.test(l))
          errors.push(`${rel}:${i + 1}: focused spec redefines a requirement id`);
      });
    }
  }
  return errors;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const errors = checkRepo(root);
  if (errors.length) {
    console.error(`spec:check found ${errors.length} problem(s):`);
    for (const e of errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log("spec:check passed.");
}

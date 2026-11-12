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
  const tracePath = path.join(root, ".kiro/specs/ghost-narrator/traceability.md");
  if (!existsSync(reqPath)) return [`missing ${reqPath}`];
  const reqText = readFileSync(reqPath, "utf8");
  const defs = parseDefinitions(reqText);
  const areas = parseAreas(reqText);
  errors.push(...checkDefinitions(defs, areas).map((e) => `requirements.md: ${e}`));
  errors.push(...checkEars(defs).map((e) => `requirements.md: ${e}`));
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
  const pkgPath = path.join(root, "package.json");
  const rootPkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, "utf8")) : {};
  errors.push(...checkVerifyScripts(taskFiles, rootPkg.scripts ?? {}));
  if (existsSync(tracePath)) {
    const ids = new Set(taskFiles.flatMap(([, ts]) => ts.map((t) => t.id)));
    errors.push(
      ...checkTraceTasks(readFileSync(tracePath, "utf8"), ids).map((e) => `traceability.md: ${e}`),
    );
  }

  const defined = new Set(defs.map((d) => d.id));
  const designPath = path.join(root, ".kiro/specs/ghost-narrator/design.md");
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

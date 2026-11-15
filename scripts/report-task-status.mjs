// Reports, for every traceability row, whether the planned code and test files exist and whether any
// existing test or code file cites one of the row's REQ ids. Run `node scripts/report-task-status.mjs` for a
// table, add `--json` for data, or `--write` to rewrite the Status column of
// .kiro/specs/ghost-narrator/traceability.md from that evidence. A status comes from files and citations
// only. It does not run tests, so "Built" means the files exist and a test names the requirement.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TRACE = join(ROOT, ".kiro", "specs", "ghost-narrator", "traceability.md");
const SKIP = new Set(["node_modules", ".git", ".next", "dist", "cdk.out", "evidence", ".kiro"]);

/** Backtick tokens that look like repository paths. */
function pathsIn(cell) {
  return [...cell.matchAll(/`([^`]+)`/g)]
    .map((m) => m[1])
    .filter((p) => p.includes("/") && !p.includes(" "));
}

/** Rows of the traceability table, with their cells split out. Returns { lines, rows }. */
export function parseTraceability(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const rows = [];
  lines.forEach((line, index) => {
    if (!line.startsWith("|") || line.startsWith("|---")) return;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells.length !== 5 || !/REQ-/.test(cells[0])) return;
    rows.push({
      index,
      ids: [...cells[0].matchAll(/REQ-[A-Z0-9]+-\d+/g)].map((m) => m[0]),
      tasks: cells[1],
      code: pathsIn(cells[2]),
      tests: pathsIn(cells[3]),
      status: cells[4],
    });
  });
  return { lines, rows };
}

/**
 * Evidence for one row. `exists(path)` and `cites(ids)` are injected so the rule can be tested.
 * Built: every planned file exists and some file cites an id. Path check needed: something exists or is
 * cited, but a planned file is missing, so the plan names a path that changed or a file that was never
 * written. Not started: nothing found.
 */
export function classifyRow(row, { exists, cites }) {
  const codeFound = row.code.filter(exists);
  const testsFound = row.tests.filter(exists);
  const cited = cites(row.ids);
  const allFiles = codeFound.length === row.code.length && testsFound.length === row.tests.length;
  let status = "Not started";
  if (allFiles && cited && row.code.length + row.tests.length > 0) status = "Built";
  else if (codeFound.length + testsFound.length > 0 || cited) status = "Path check needed";
  return {
    status,
    codeMissing: row.code.filter((p) => !exists(p)),
    testsMissing: row.tests.filter((p) => !exists(p)),
    cited,
  };
}

/** True when `p` names a file or folder, where a star in the last part matches any run of characters. */
export function pathExists(root, p) {
  if (!p.includes("*")) return existsSync(join(root, p));
  const dir = join(root, dirname(p));
  if (!existsSync(dir)) return false;
  const name = p.slice(p.lastIndexOf("/") + 1);
  const pattern = new RegExp(
    "^" +
      name
        .split("*")
        .map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join(".*") +
      "$",
  );
  return readdirSync(dir).some((entry) => pattern.test(entry));
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|mjs)$/.test(entry)) out.push(full);
  }
  return out;
}

/** Existing files with the same base name as a missing planned path. */
export function candidatesFor(missing, files) {
  const base = missing.slice(missing.lastIndexOf("/") + 1);
  return files.filter((file) => file.slice(file.lastIndexOf("/") + 1) === base);
}

function repoCiter() {
  const files = walk(ROOT).map((file) => ({ file, text: readFileSync(file, "utf8") }));
  return (ids) => files.some(({ text }) => ids.some((id) => text.includes(id)));
}

/** Rewrites the Status cell of each row. Returns the new text. */
export function applyStatuses(lines, results) {
  const out = [...lines];
  for (const { index, status } of results) {
    const cells = out[index].split("|");
    cells[cells.length - 2] = ` ${status} `;
    out[index] = cells.join("|");
  }
  return out.join("\n");
}

/** Reads the traceability table and the repository, and returns each row with its computed status. */
export function computeStatuses() {
  const { lines, rows } = parseTraceability(readFileSync(TRACE, "utf8"));
  const cites = repoCiter();
  const exists = (p) => pathExists(ROOT, p);
  const results = rows.map((row) => ({
    ...row,
    current: row.status,
    ...classifyRow(row, { exists, cites: () => cites(row.ids) }),
  }));
  return { lines, results };
}

function main(argv) {
  const { lines, results } = computeStatuses();
  if (argv.includes("--write")) {
    writeFileSync(TRACE, applyStatuses(lines, results));
    process.stdout.write(`Rewrote ${results.length} status cells in ${TRACE}\n`);
    return;
  }
  if (argv.includes("--json")) {
    process.stdout.write(JSON.stringify(results, null, 2) + "\n");
    return;
  }
  if (argv.includes("--suggest")) {
    const files = walk(ROOT).map((f) =>
      f
        .slice(ROOT.length + 1)
        .split("\\")
        .join("/"),
    );
    for (const r of results) {
      for (const p of [...r.codeMissing, ...r.testsMissing]) {
        const found = candidatesFor(p, files);
        process.stdout.write(
          `${p} => ${found.length === 0 ? "no file with that name" : found.join(", ")}\n`,
        );
      }
    }
    return;
  }
  const counts = {};
  for (const r of results) counts[r.status] = (counts[r.status] ?? 0) + 1;
  process.stdout.write(
    `Rows: ${results.length}. ${Object.entries(counts)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ")}\n\n`,
  );
  process.stdout.write(
    "| Status | REQ ids | Missing code | Missing tests | Cited |\n|---|---|---|---|---|\n",
  );
  for (const r of results) {
    process.stdout.write(
      `| ${r.status} | ${r.ids.join(", ")} | ${r.codeMissing.join(", ") || "none"} | ${r.testsMissing.join(", ") || "none"} | ${r.cited ? "yes" : "no"} |\n`,
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2));

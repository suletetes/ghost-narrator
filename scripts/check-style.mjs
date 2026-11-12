#!/usr/bin/env node
// Writing style gate: no em dashes, no spaced en dashes, no banned filler phrases.
// Usage: node scripts/check-style.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const CHECKED_EXTENSIONS = new Set([
  ".md",
  ".mdx",
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".json",
  ".css",
  ".html",
  ".yml",
  ".yaml",
  ".hook",
  ".txt",
  ".toml",
  ".jsx",
  ".cjs",
  ".mts",
  ".cts",
]);

const EM_DASH = "\u2014";
const SPACED_EN_DASH = " \u2013 ";
// Look-alikes that would dodge the em dash rule: figure dash, horizontal bar,
// two-em and three-em dash, small em dash, fullwidth hyphen-minus, and the
// non-breaking hyphen.
const LOOKALIKE_DASHES = [
  ["\u2012", "figure dash (U+2012)"],
  ["\u2015", "horizontal bar (U+2015)"],
  ["\u2E3A", "two-em dash (U+2E3A)"],
  ["\u2E3B", "three-em dash (U+2E3B)"],
  ["\uFE58", "small em dash (U+FE58)"],
  ["\uFF0D", "fullwidth hyphen-minus (U+FF0D)"],
  ["\u2011", "non-breaking hyphen (U+2011)"],
];
const EMOJI = /\p{Extended_Pictographic}/u;

export const BANNED_PHRASES = [
  "leverage",
  "leveraging",
  "seamless",
  "seamlessly",
  "robust",
  "delve",
  "game-changing",
  "in today's fast-paced world",
  "it's worth noting",
];

const ALWAYS_SKIPPED_DIRS = new Set([
  ".git",
  "node_modules",
  ".next",
  "dist",
  "cdk.out",
  "coverage",
]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const BANNED_REGEXES = BANNED_PHRASES.map((phrase) => ({
  phrase,
  regex: new RegExp(`(^|[^A-Za-z])${escapeRegExp(phrase)}($|[^A-Za-z])`, "i"),
}));

/**
 * Scan one text blob. Returns violations with 1-based line numbers.
 * @param {string} text
 * @param {string} file
 * @returns {{file: string, line: number, message: string}[]}
 */
export function scanText(text, file) {
  const violations = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((content, index) => {
    const line = index + 1;
    if (content.includes(EM_DASH)) {
      violations.push({ file, line, message: "em dash (U+2014)" });
    }
    if (content.includes(SPACED_EN_DASH)) {
      violations.push({ file, line, message: "en dash used as a dash (U+2013)" });
    }
    for (const [char, name] of LOOKALIKE_DASHES) {
      if (content.includes(char)) violations.push({ file, line, message: name });
    }
    if (EMOJI.test(content)) {
      violations.push({ file, line, message: "emoji or pictograph" });
    }
    for (const { phrase, regex } of BANNED_REGEXES) {
      if (regex.test(content)) {
        violations.push({ file, line, message: `banned phrase "${phrase}"` });
      }
    }
  });
  return violations;
}

/**
 * Parse an ignore file. One entry per line. "#" starts a comment.
 * An entry ending in "/" ignores a directory prefix. Otherwise it matches
 * an exact relative path or a file base name.
 * @param {string} text
 */
export function parseIgnore(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*$/, "").trim())
    .filter(Boolean);
}

/**
 * @param {string} relPath posix style relative path
 * @param {string[]} entries
 */
export function isIgnored(relPath, entries) {
  const base = relPath.split("/").pop();
  return entries.some((entry) => {
    if (entry.endsWith("/")) return relPath.startsWith(entry);
    return relPath === entry || base === entry;
  });
}

function walk(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    if (ALWAYS_SKIPPED_DIRS.has(name)) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(root, full, out);
    else out.push(path.relative(root, full).split(path.sep).join("/"));
  }
  return out;
}

/** Tracked plus untracked-not-ignored files; falls back to a directory walk. */
export function listFiles(root) {
  try {
    const output = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const files = output.split("\n").filter(Boolean);
    if (files.length > 0) return files.filter((f) => existsSync(path.join(root, f)));
  } catch {
    // not a git repository, fall through
  }
  return walk(root);
}

/**
 * @param {string} root
 * @returns {{file: string, line: number, message: string}[]}
 */
export function scanRepo(root) {
  const ignorePath = path.join(root, ".stylecheckignore");
  const entries = existsSync(ignorePath) ? parseIgnore(readFileSync(ignorePath, "utf8")) : [];
  const violations = [];
  for (const file of listFiles(root)) {
    if (!CHECKED_EXTENSIONS.has(path.extname(file).toLowerCase())) continue;
    if (isIgnored(file, entries)) continue;
    violations.push(...scanText(readFileSync(path.join(root, file), "utf8"), file));
  }
  return violations;
}

function main() {
  const root = process.cwd();
  const violations = scanRepo(root);
  for (const v of violations) console.error(`${v.file}:${v.line}: ${v.message}`);
  if (violations.length > 0) {
    console.error(`style:check failed with ${violations.length} violation(s).`);
    process.exit(1);
  }
  console.log("style:check passed.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}

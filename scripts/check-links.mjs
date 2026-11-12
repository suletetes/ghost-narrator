#!/usr/bin/env node
// Markdown link and anchor gate. Checks that every relative link points to an
// existing file or directory and that every #anchor matches a heading in the
// target file. External http(s) links are counted, not fetched (offline safe).
// Run: npm run links:check
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".agents",
  "dist",
  ".next",
  "cdk.out",
  "coverage",
]);

export function listMarkdown(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) listMarkdown(root, full, out);
    else if (name.endsWith(".md")) out.push(path.relative(root, full).split(path.sep).join("/"));
  }
  return out.sort();
}

/** Blank out fenced code blocks and inline code, keeping line numbers. */
export function stripCode(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence = null;
  return lines.map((line) => {
    const m = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
      return "";
    }
    if (m) {
      fence = m[1];
      return "";
    }
    return line.replace(/(`+)[^`]*?\1/g, (s) => " ".repeat(s.length));
  });
}

/** GitHub style heading slug. */
export function slugify(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

/** All anchors a file offers: heading slugs (with -1, -2 duplicates) and explicit ids. */
export function anchorsOf(markdown) {
  const seen = new Map();
  const anchors = new Set();
  for (const line of stripCode(markdown)) {
    const m = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (m) {
      const text = m[1]
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, "$1");
      const base = slugify(text);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      anchors.add(n === 0 ? base : `${base}-${n}`);
    }
  }
  for (const m of markdown.matchAll(/<a\s+(?:name|id)="([^"]+)"/g)) anchors.add(m[1]);
  return anchors;
}

/** Link targets with their 1-based line numbers. */
export function findLinks(markdown) {
  const links = [];
  stripCode(markdown).forEach((line, i) => {
    for (const m of line.matchAll(
      /!?\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g,
    )) {
      links.push({ line: i + 1, target: m[1] });
    }
    const ref = /^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+"[^"]*")?\s*$/.exec(line);
    if (ref) links.push({ line: i + 1, target: ref[1] });
  });
  return links;
}

export function checkLinks(root) {
  const errors = [];
  let external = 0;
  const files = listMarkdown(root);
  const anchorCache = new Map();
  const anchorsFor = (rel) => {
    if (!anchorCache.has(rel)) {
      anchorCache.set(rel, anchorsOf(readFileSync(path.join(root, rel), "utf8")));
    }
    return anchorCache.get(rel);
  };
  for (const rel of files) {
    const text = readFileSync(path.join(root, rel), "utf8");
    for (const { line, target } of findLinks(text)) {
      if (/^(https?:)?\/\//i.test(target)) {
        external += 1;
        continue;
      }
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue; // mailto:, tel:
      const hashAt = target.indexOf("#");
      const rawPath = hashAt === -1 ? target : target.slice(0, hashAt);
      const anchor = hashAt === -1 ? "" : decodeURIComponent(target.slice(hashAt + 1));
      let pathPart;
      try {
        pathPart = decodeURIComponent(rawPath);
      } catch {
        errors.push(`${rel}:${line}: bad percent-encoding in ${target}`);
        continue;
      }
      const resolved = pathPart.startsWith("/")
        ? path.join(root, pathPart)
        : pathPart === ""
          ? path.join(root, rel)
          : path.join(root, path.dirname(rel), pathPart);
      const relTarget = path.relative(root, resolved).split(path.sep).join("/");
      if (relTarget.startsWith("..")) {
        errors.push(`${rel}:${line}: link leaves the repository: ${target}`);
        continue;
      }
      if (!existsSync(resolved)) {
        errors.push(`${rel}:${line}: missing file ${target}`);
        continue;
      }
      if (anchor) {
        if (!statSync(resolved).isFile() || !resolved.endsWith(".md")) continue;
        if (!anchorsFor(relTarget).has(anchor.toLowerCase())) {
          errors.push(`${rel}:${line}: no heading for anchor #${anchor} in ${relTarget}`);
        }
      }
    }
  }
  return { errors, files: files.length, external };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const { errors, files, external } = checkLinks(root);
  if (errors.length) {
    console.error(`links:check found ${errors.length} problem(s):`);
    for (const e of errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(`links:check passed (${files} files, ${external} external links not fetched).`);
}

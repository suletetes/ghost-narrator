#!/usr/bin/env node
// Design token sync and drift gate.
// ghost-narrator-ui/tokens.css is the only source of truth. Vercel builds
// apps/booth with that folder as the root, so the build cannot import files
// outside it. This script keeps a copy inside the app. The copy is the source
// minus the Tailwind v4 @theme mapping at the end, because apps/booth has no
// Tailwind yet and plain CSS processing warns on @theme. When Tailwind is
// installed, set STRIP_TAILWIND to false and run tokens:sync.
// Run: npm run tokens:sync   copies the source over the app copy
//      npm run tokens:check  fails when the copy differs or is missing
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SOURCE = "ghost-narrator-ui/tokens.css";
export const TARGET = "apps/booth/app/tokens.css";
export const STRIP_TAILWIND = true;
const TAILWIND_MARKER = "/*\n * Tailwind v4 theme mapping.";

/** The text the app copy must contain for a given source text. */
export function expectedCopy(sourceText) {
  if (!STRIP_TAILWIND) return sourceText;
  const at = sourceText.indexOf(TAILWIND_MARKER);
  return at === -1 ? sourceText : sourceText.slice(0, at).trimEnd() + "\n";
}

/** Compare the source and the copy under root. Returns a list of problems. */
export function checkTokens(root) {
  const source = path.join(root, SOURCE);
  const target = path.join(root, TARGET);
  if (!existsSync(source)) return [`${SOURCE} is missing`];
  if (!existsSync(target)) return [`${TARGET} is missing. Run npm run tokens:sync`];
  if (readFileSync(target, "utf8") !== expectedCopy(readFileSync(source, "utf8"))) {
    return [`${TARGET} differs from ${SOURCE}. Run npm run tokens:sync`];
  }
  return [];
}

/** Copy the source over the app copy under root. */
export function syncTokens(root) {
  const text = readFileSync(path.join(root, SOURCE), "utf8");
  writeFileSync(path.join(root, TARGET), expectedCopy(text));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const mode = process.argv[2];
  if (mode === "--check") {
    const problems = checkTokens(root);
    if (problems.length > 0) {
      for (const p of problems) console.error(`tokens:check: ${p}`);
      process.exit(1);
    }
    console.log(`tokens:check: ${TARGET} matches ${SOURCE}`);
  } else if (mode === "--write") {
    syncTokens(root);
    console.log(`tokens:sync: wrote ${TARGET} from ${SOURCE}`);
  } else {
    console.error("usage: sync-tokens.mjs --check | --write");
    process.exit(2);
  }
}

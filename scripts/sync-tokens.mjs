#!/usr/bin/env node
// Design token sync and drift gate.
// ghost-narrator-ui/tokens.css is the only source of truth. Vercel builds
// apps/booth with that folder as the root, so the build cannot import files
// outside it. This script keeps a byte-identical copy inside the app.
// Run: npm run tokens:sync   copies the source over the app copy
//      npm run tokens:check  fails when the copy differs or is missing
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SOURCE = "ghost-narrator-ui/tokens.css";
export const TARGET = "apps/booth/app/tokens.css";

/** Compare the source and the copy under root. Returns a list of problems. */
export function checkTokens(root) {
  const source = path.join(root, SOURCE);
  const target = path.join(root, TARGET);
  if (!existsSync(source)) return [`${SOURCE} is missing`];
  if (!existsSync(target)) return [`${TARGET} is missing. Run npm run tokens:sync`];
  if (!readFileSync(source).equals(readFileSync(target))) {
    return [`${TARGET} differs from ${SOURCE}. Run npm run tokens:sync`];
  }
  return [];
}

/** Copy the source over the app copy under root. */
export function syncTokens(root) {
  copyFileSync(path.join(root, SOURCE), path.join(root, TARGET));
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

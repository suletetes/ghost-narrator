// Runs the analysis pipeline over a local clip (gate G1 and the demo bundle). It bundles
// worker/src/local-run.ts with esbuild into a temporary file and calls its main(). See docs/RUNBOOK.md.
//   node scripts/run-local-analysis.mjs --clip <file> [--out <folder>] [--live --confirm-cost]
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = mkdtempSync(join(tmpdir(), "gn-local-run-"));
const bundle = join(scratch, "local-run.mjs");
try {
  await build({
    entryPoints: [join(ROOT, "worker", "src", "local-run.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    outfile: bundle,
    logLevel: "error",
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
    },
  });
  const { main } = await import(pathToFileURL(bundle).href);
  process.exitCode = await main(process.argv.slice(2), process.env);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

// Runs the analysis pipeline over a local clip (gate G1 and the demo bundle). It bundles
// worker/src/local-run.ts with esbuild into a temporary file and calls its main(). See docs/RUNBOOK.md.
//   node scripts/run-local-analysis.mjs --clip <file> [--out <folder>] [--live --confirm-cost]
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);

// Refuse bad usage before the (slow) bundle step. The messages match parseLocalArgs in
// worker/src/local-run.ts, which still parses every argument after the bundle.
const USAGE =
  "usage: run-local-analysis --clip <file> [--out <folder>] [--live --confirm-cost]\n" +
  "Without --live the run uses fake adapters. --live calls Bedrock and Polly with your own credentials and can cost money.\n";
const hasValue = (flag) => {
  const i = args.indexOf(flag);
  return i !== -1 && args[i + 1] !== undefined && !args[i + 1].startsWith("--");
};
if (!hasValue("--clip")) {
  process.stderr.write(`--clip is required.\n${USAGE}\n`);
  process.exit(2);
}
if (args.includes("--live") && !args.includes("--confirm-cost")) {
  process.stderr.write(`--live needs --confirm-cost, because it calls paid services.\n${USAGE}\n`);
  process.exit(2);
}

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
  process.exitCode = await main(args, process.env);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

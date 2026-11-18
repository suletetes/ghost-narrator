// Scores the recorded prompt answers in worker/src/drafter/eval-golden.ts.
// Offline (default): deterministic rules, no AWS call.
// Live: `node scripts/run-eval.mjs --live --judge-model <id>` uses Bedrock Converse with a judge
// model that must differ from BEDROCK_MODEL_ID, so a model does not grade its own output.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "worker", "src", "drafter");
const scratch = mkdtempSync(join(tmpdir(), "gn-prompt-eval-"));

try {
  await build({
    entryPoints: [
      join(SOURCE, "eval.ts"),
      join(SOURCE, "eval-golden.ts"),
      join(SOURCE, "bedrock.ts"),
    ],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    outdir: scratch,
    outExtension: { ".js": ".mjs" },
    logLevel: "error",
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
    },
  });

  const load = async (name) => import(pathToFileURL(join(scratch, `${name}.mjs`)).href);
  const { evaluate, ruleJudge, judgeWithClient } = await load("eval");
  const { GOLDEN_CASES } = await load("eval-golden");
  const { converseClientFrom } = await load("bedrock");

  const args = process.argv.slice(2);
  const live = args.includes("--live");
  const flagIndex = args.indexOf("--judge-model");
  const judgeModel = flagIndex === -1 ? undefined : args[flagIndex + 1];

  let judge = ruleJudge;
  if (live) {
    if (!judgeModel) throw new Error("--live needs --judge-model <id>.");
    if (judgeModel === process.env.BEDROCK_MODEL_ID?.trim()) {
      throw new Error("The judge model must differ from BEDROCK_MODEL_ID.");
    }
    const { BedrockRuntimeClient } = await import("@aws-sdk/client-bedrock-runtime");
    const client = new BedrockRuntimeClient({ region: process.env.AWS_REGION ?? "us-east-1" });
    judge = judgeWithClient(converseClientFrom(client), judgeModel);
  }

  const result = await evaluate(GOLDEN_CASES, judge);
  if (!result.ok) {
    console.error(`Evaluation failed: ${result.error.code}: ${result.error.message}`);
    process.exitCode = 1;
  } else {
    const mode = live ? `live judge ${judgeModel}` : "deterministic rules";
    console.log(`Prompt evaluation (${mode})`);
    console.log(JSON.stringify(result.value, null, 2));
    if (!result.value.passed) process.exitCode = 1;
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

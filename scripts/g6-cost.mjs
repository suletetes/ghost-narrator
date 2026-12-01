#!/usr/bin/env node
// Computes G6 cost per video minute from a measured run's token totals.
// Usage: node scripts/g6-cost.mjs --input <tokens> --output <tokens> --minutes <n>
// Or:    node scripts/g6-cost.mjs --cloudwatch-log <group> --minutes <n>
// Prices are the verified Amazon Nova Lite v1 (amazon.nova-lite-v1:0) rates in docs/COST.md.
import { execFileSync } from "node:child_process";

const PRICE_INPUT_PER_M = 0.06;
const PRICE_OUTPUT_PER_M = 0.24;

function argsOf(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[i + 1];
  }
  return out;
}

const a = argsOf(process.argv.slice(2));
let input = Number(a.input);
let output = Number(a.output);

if (a["cloudwatch-log"] && !Number.isFinite(input)) {
  // Sums BEDROCK_USAGE lines from a log group for the run window the caller queried.
  // Use --since/--until to pass an ISO window, or take the whole group.
  const query = [
    "fields @timestamp, @message",
    "filter @message like /BEDROCK_USAGE/",
    "parse @message /BEDROCK_USAGE input=(?<in>\\d+) output=(?<out>\\d+)/",
    "stats sum(in) as inputTokens, sum(out) as outputTokens",
  ].join(" | ");
  const cmd = [
    "logs",
    "start-query",
    "--log-group-name",
    a["cloudwatch-log"],
    "--query-string",
    query,
  ];
  if (a.since) cmd.push("--start-time", String(Math.floor(Date.parse(a.since) / 1000)));
  if (a.until) cmd.push("--end-time", String(Math.floor(Date.parse(a.until) / 1000)));
  const raw = execFileSync("aws", cmd, { encoding: "utf8" });
  const id = JSON.parse(raw).queryId;
  let result;
  for (let i = 0; i < 30; i++) {
    result = JSON.parse(
      execFileSync("aws", ["logs", "get-query-results", "--query-id", id, "--output", "json"], {
        encoding: "utf8",
      }),
    );
    if (result.status === "Complete") break;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
  const fields = result.results?.[0] ?? [];
  const get = (name) => Number(fields.find((f) => f.field === name)?.value ?? 0);
  input = get("inputTokens");
  output = get("outputTokens");
}

const minutes = Number(a.minutes);
if (
  !Number.isFinite(input) ||
  !Number.isFinite(output) ||
  !Number.isFinite(minutes) ||
  minutes <= 0
) {
  console.error(
    "Usage: node scripts/g6-cost.mjs --input <tokens> --output <tokens> --minutes <n>\n" +
      "   or: node scripts/g6-cost.mjs --cloudwatch-log <group> --since <iso> --until <iso> --minutes <n>",
  );
  process.exit(1);
}

const bedrock = (input * PRICE_INPUT_PER_M + output * PRICE_OUTPUT_PER_M) / 1_000_000;
const infra = Number(a.infra ?? 0);
const total = bedrock + infra;
console.log(
  JSON.stringify(
    {
      inputTokens: input,
      outputTokens: output,
      minutes,
      bedrockUsd: Number(bedrock.toFixed(8)),
      infraUsd: infra,
      totalUsd: Number(total.toFixed(8)),
      costPerVideoMinuteUsd: Number((total / minutes).toFixed(8)),
      prices: {
        inputPer1M: PRICE_INPUT_PER_M,
        outputPer1M: PRICE_OUTPUT_PER_M,
        source: "docs/COST.md, verified 2026-11-30 (AWS Price List, Nova Lite, us-east-1)",
      },
    },
    null,
    2,
  ),
);

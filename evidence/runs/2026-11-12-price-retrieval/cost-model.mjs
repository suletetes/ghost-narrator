// Recomputes every worked total in docs/COST.md.
// Unit prices are the Verified rows (see extract-output.txt). Workload sizes
// are Assumptions chosen by the maintainer, listed in the WORK block.
// Run: node evidence/runs/2026-11-12-price-retrieval/cost-model.mjs

const PRICE = {
  // Bedrock, US East (N. Virginia), in-region on-demand, USD per 1M tokens.
  nova2Lite: { in: 0.33, out: 2.75 },
  haiku45: { in: 1.1, out: 5.5 },
  sonnet45: { in: 3.3, out: 16.5 },
  polly: { standard: 4, neural: 16 }, // USD per 1M characters
  lambdaGbSecond: 0.0000166667,
  lambdaRequest: 0.0000002,
  s3GbMonth: 0.023,
  s3PutPer1000: 0.005,
  s3GetPer10000: 0.004,
  ddbWritePerM: 0.625,
  ddbReadPerM: 0.125,
  fargateVcpuHour: 0.04048,
  fargateGbHour: 0.004445,
  vercelProMonth: 20,
};

const WORK = {
  frame: { w: 1280, h: 720 },
  claudePatch: 28, // visual token = 28x28 pixel patch (Anthropic vision docs)
  novaImageTokens: 230, // flat tokens per image (Nova 2 user guide)
  promptTextTokens: 400, // Assumption
  draftOutTokens: 250, // Assumption
  criticInTextTokens: 650, // Assumption: prompt 400 + draft 250, text only
  criticOutTokens: 150, // Assumption
  pollyCharsPerMinute: 600, // Assumption, from 6,000 characters per 10 minute film
  workerGbSecondsPerMinute: 60, // Assumption: 2 GB memory x 30 s per film minute
  lambdaInvocationsPerShot: 2, // Assumption
  s3GbPerMinute: 0.01, // Assumption: 10 MB per film minute stored
  s3Months: 3, // Assumption: stored through the hosting window
  s3PutsPerShot: 2,
  s3GetsPerShot: 10,
  ddbWritesPerShot: 10,
  ddbReadsPerShot: 20,
  fargate: { vcpu: 0.25, gb: 0.5 },
  shotsPerMinute: 7.5, // 15 shots in 2 minutes, 75 in 10
  devClips: 100,
  devFilms: 5,
};

const f = (n, d = 4) => `$${n.toFixed(d)}`;
const log = (s = "") => console.log(s);

const claudeImageTokens =
  Math.ceil(WORK.frame.w / WORK.claudePatch) * Math.ceil(WORK.frame.h / WORK.claudePatch);

function perShotTokens(model) {
  const image = model === "nova2Lite" ? WORK.novaImageTokens : claudeImageTokens;
  const inTok = WORK.promptTextTokens + image + WORK.criticInTextTokens;
  const outTok = WORK.draftOutTokens + WORK.criticOutTokens;
  return { image, inTok, outTok };
}

function bedrockPerShot(model) {
  const t = perShotTokens(model);
  const p = PRICE[model];
  return (t.inTok * p.in + t.outTok * p.out) / 1e6;
}

function job(minutes, model) {
  const shots = Math.round(minutes * WORK.shotsPerMinute);
  const bedrock = shots * bedrockPerShot(model);
  const chars = minutes * WORK.pollyCharsPerMinute;
  const polly = (chars * PRICE.polly.neural) / 1e6;
  const lambda =
    minutes * WORK.workerGbSecondsPerMinute * PRICE.lambdaGbSecond +
    shots * WORK.lambdaInvocationsPerShot * PRICE.lambdaRequest;
  const s3 =
    minutes * WORK.s3GbPerMinute * WORK.s3Months * PRICE.s3GbMonth +
    (shots * WORK.s3PutsPerShot * PRICE.s3PutPer1000) / 1000 +
    (shots * WORK.s3GetsPerShot * PRICE.s3GetPer10000) / 10000;
  const ddb =
    (shots * WORK.ddbWritesPerShot * PRICE.ddbWritePerM) / 1e6 +
    (shots * WORK.ddbReadsPerShot * PRICE.ddbReadPerM) / 1e6;
  return {
    minutes,
    shots,
    chars,
    bedrock,
    polly,
    lambda,
    s3,
    ddb,
    total: bedrock + polly + lambda + s3 + ddb,
  };
}

log("## Per shot tokens");
for (const m of ["nova2Lite", "haiku45", "sonnet45"]) {
  const t = perShotTokens(m);
  log(
    `${m}: image ${t.image} tokens, input ${t.inTok}, output ${t.outTok}, cost ${f(bedrockPerShot(m), 6)} ` +
      `= (${t.inTok} x ${PRICE[m].in} + ${t.outTok} x ${PRICE[m].out}) / 1e6`,
  );
}
log(
  `Claude image tokens at ${WORK.frame.w}x${WORK.frame.h}: ceil(${WORK.frame.w}/28) x ceil(${WORK.frame.h}/28) = ${claudeImageTokens}`,
);

log("\n## Jobs (Bedrock + Polly Neural + Lambda + S3 + DynamoDB)");
const jobs = {};
for (const minutes of [2, 10]) {
  for (const m of ["nova2Lite", "haiku45", "sonnet45"]) {
    const j = job(minutes, m);
    jobs[`${minutes}-${m}`] = j;
    log(
      `${minutes} min, ${j.shots} shots, ${m}: bedrock ${f(j.bedrock)}, polly ${f(j.polly)} (${j.chars} chars), ` +
        `lambda ${f(j.lambda)}, s3 ${f(j.s3)}, ddb ${f(j.ddb)}, total ${f(j.total)}`,
    );
  }
}

log("\n## Development month (100 two-minute test clips + 5 ten-minute demo films)");
const tiers = {
  lean: { clip: "nova2Lite", film: "haiku45" },
  comfortable: { clip: "haiku45", film: "sonnet45" },
};
const dev = {};
for (const [name, t] of Object.entries(tiers)) {
  dev[name] =
    WORK.devClips * jobs[`2-${t.clip}`].total + WORK.devFilms * jobs[`10-${t.film}`].total;
  log(
    `${name}: ${WORK.devClips} x ${f(jobs[`2-${t.clip}`].total)} (${t.clip}) + ${WORK.devFilms} x ${f(jobs[`10-${t.film}`].total)} (${t.film}) = ${f(dev[name], 2)}`,
  );
}
const runawayFilms = 100;
const runawayPublic = 200;
dev.runaway = (runawayFilms + runawayPublic) * jobs["10-sonnet45"].total;
log(
  `runaway: (${runawayFilms} dev + ${runawayPublic} public) ten-minute films x ${f(jobs["10-sonnet45"].total)} (sonnet45) = ${f(dev.runaway, 2)}`,
);

log("\n## Hosting window");
const start = Date.UTC(2026, 10, 12);
const end = Date.UTC(2027, 0, 29);
const days = (end - start) / 86400000;
const hours = days * 24;
const fargateHour =
  WORK.fargate.vcpu * PRICE.fargateVcpuHour + WORK.fargate.gb * PRICE.fargateGbHour;
const fargate = fargateHour * hours;
log(`days from 2026-11-12 to 2027-01-29: ${days}; hours: ${hours}`);
log(
  `Fargate ${WORK.fargate.vcpu} vCPU + ${WORK.fargate.gb} GB: ${f(fargateHour, 6)} per hour x ${hours} = ${f(fargate, 2)}`,
);
const proMonths = 3;
log(
  `Vercel Pro: ${proMonths} billing months (Nov, Dec, Jan) x $${PRICE.vercelProMonth} = ${f(proMonths * PRICE.vercelProMonth, 2)}`,
);

log("\n## Project totals (one development month + hosting window)");
const lean = dev.lean;
const comfortable = dev.comfortable + fargate + proMonths * PRICE.vercelProMonth;
const runaway = dev.runaway + fargate + proMonths * PRICE.vercelProMonth;
log(`lean (Hobby, no Fargate): ${f(lean, 2)}`);
log(`comfortable (Pro, Fargate, mid model for films): ${f(comfortable, 2)}`);
log(`runaway: ${f(runaway, 2)}`);

log("\n## Abuse cap");
for (const budget of [25, 50]) {
  const n = Math.floor(budget / jobs["10-sonnet45"].total);
  log(
    `${f(budget, 0)} budget / ${f(jobs["10-sonnet45"].total)} per ten-minute film (sonnet45) = ${n} films`,
  );
}
log(
  `Per-job ceiling at a 10 minute cap, mid model: ${f(jobs["10-sonnet45"].total)}; at a 2 minute cap: ${f(jobs["2-sonnet45"].total)}`,
);

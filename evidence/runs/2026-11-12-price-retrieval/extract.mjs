// Reads the public AWS Price List bulk files for us-east-1 and prints only the
// rows used by docs/COST.md. Raw files are fetched into memory and not saved.
// Run: node evidence/runs/2026-11-12-price-retrieval/extract.mjs

const BASE = "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws";

async function load(offer) {
  const res = await fetch(`${BASE}/${offer}/current/us-east-1/index.json`);
  if (!res.ok) throw new Error(`${offer}: HTTP ${res.status}`);
  return res.json();
}

function rows(offer, data, keep) {
  console.log(`## ${offer} (publicationDate ${data.publicationDate})`);
  for (const [sku, product] of Object.entries(data.products)) {
    const attrs = product.attributes;
    if (!keep(attrs)) continue;
    for (const term of Object.values(data.terms.OnDemand?.[sku] ?? {})) {
      for (const dim of Object.values(term.priceDimensions)) {
        const label = attrs.model ?? attrs.usagetype;
        const detail = attrs.model
          ? `${attrs.feature} | ${attrs.inferenceType} | ${dim.description.split("|").pop()}`
          : dim.description;
        console.log(
          `${label} | ${detail} | ${dim.beginRange}-${dim.endRange} ${dim.unit} | USD ${Number(dim.pricePerUnit.USD)}`,
        );
      }
    }
  }
  console.log("");
}

const polly = await load("AmazonPolly");
rows("AmazonPolly", polly, (a) =>
  /^USE1-SynthesizeSpeech(Neural)?-Characters$/.test(a.usagetype ?? ""),
);

const lambda = await load("AWSLambda");
rows("AWSLambda", lambda, (a) => ["Request", "Lambda-GB-Second"].includes(a.usagetype));

const s3 = await load("AmazonS3");
rows("AmazonS3", s3, (a) =>
  ["TimedStorage-ByteHrs", "Requests-Tier1", "Requests-Tier2"].includes(a.usagetype),
);

const ddb = await load("AmazonDynamoDB");
rows("AmazonDynamoDB", ddb, (a) =>
  ["TimedStorage-ByteHrs", "WriteRequestUnits", "ReadRequestUnits"].includes(a.usagetype),
);

const ecs = await load("AmazonECS");
rows("AmazonECS (Fargate, Linux x86)", ecs, (a) =>
  ["USE1-Fargate-vCPU-Hours:perCPU", "USE1-Fargate-GB-Hours"].includes(a.usagetype),
);

const fm = await load("AmazonBedrockFoundationModels");
rows(
  "AmazonBedrockFoundationModels (Claude, on-demand and batch tokens)",
  fm,
  (a) =>
    ["Claude Haiku 4.5", "Claude Sonnet 4.5"].includes(a.model) &&
    a.regionCode === "us-east-1" &&
    /^(Input|Output) tokens$/.test(a.inferenceType ?? "") &&
    /^(On-demand|Batch) Inference$/.test(a.feature ?? ""),
);

const bedrock = await load("AmazonBedrock");
rows("AmazonBedrock (Amazon Nova 2.0 Lite, in-region standard tokens)", bedrock, (a) =>
  ["USE1-Nova2.0Lite-input-tokens", "USE1-Nova2.0Lite-output-tokens"].includes(a.usagetype),
);

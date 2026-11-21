import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// infra/README.md must describe the stacks as they are: the worker timeout, the worker grants, and where
// GITHUB_REPOSITORY is set (the environment, not a CDK context key).

const README = new URL("../README.md", import.meta.url);

/** Rows of the first markdown table after `heading`, each as trimmed cells. The header row is included. */
function tableAfter(text: string, heading: string): string[][] {
  const start = text.indexOf(heading);
  if (start < 0) throw new Error(`infra/README.md has no "${heading}" section`);
  const rows: string[][] = [];
  for (const line of text.slice(start).split("\n").slice(1)) {
    if (line.startsWith("|")) {
      if (line.startsWith("|---") || line.startsWith("| ---")) continue;
      rows.push(
        line
          .split("|")
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    } else if (rows.length > 0) {
      break;
    }
  }
  return rows;
}

describe("infra/README.md matches the stacks (worker timeout, grants, GITHUB_REPOSITORY)", () => {
  const text = readFileSync(README, "utf8");
  const stacks = tableAfter(text, "## Stacks");
  const contextKeys = tableAfter(text, "CDK context keys");
  const environment = tableAfter(text, "## Required environment");

  it("gives the worker the 900 s timeout and not 300 s", () => {
    const row = stacks.find((cells) => cells[0] === "`GhostNarratorWorker`");
    if (!row) throw new Error("the Stacks table has no GhostNarratorWorker row");
    expect(row[1]).toContain("900 s");
    expect(row[1]).not.toMatch(/\b300 s\b/);
  });

  it("names the S3 list permission on the worker row", () => {
    const row = stacks.find((cells) => cells[0] === "`GhostNarratorWorker`");
    expect(row?.[1]).toContain("s3:ListBucket");
  });

  it("does not list GITHUB_REPOSITORY as a CDK context key", () => {
    const keys = contextKeys.map((cells) => cells[0]);
    expect(keys).toContain("`BEDROCK_MODEL_ID`");
    expect(keys).not.toContain("`GITHUB_REPOSITORY`");
  });

  it("lists GITHUB_REPOSITORY in the required environment table", () => {
    const names = environment.map((cells) => cells[0]);
    expect(names).toContain("`GITHUB_REPOSITORY`");
  });

  it("lists the context keys added by the audit fixes", () => {
    const keys = contextKeys.map((cells) => cells[0]);
    for (const key of [
      "`STAGE`",
      "`WORKER_RESERVED_CONCURRENCY`",
      "`BEDROCK_INFERENCE_REGIONS`",
      "`GITHUB_OIDC_PROVIDER_ARN`",
    ]) {
      expect(keys.some((cell) => cell?.startsWith(key) === true)).toBe(true);
    }
  });

  it("documents that budgets need email confirmation and alert but do not hard-cap (audit finding 11)", () => {
    expect(text).toMatch(/confirm the email subscription/i);
    expect(text).toMatch(/alert only/i);
    expect(text).toContain("do not hard-cap");
  });

  it("documents versioning, noncurrent expiration and why SSE-S3 is used (audit findings 1 and 10)", () => {
    expect(text).toContain("versioned");
    expect(text).toContain("Superseded versions");
    expect(text).toContain("SSE-S3");
    expect(text).toContain("CMK");
    expect(text).toContain("access logs");
  });
});

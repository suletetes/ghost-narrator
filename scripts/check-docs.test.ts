import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const read = (rel: string): string => readFileSync(path.join(root, rel), "utf8");

const adrDir = path.join(root, "docs", "adr");
const adrs = readdirSync(adrDir).filter((f) => /^\d{4}-.+\.md$/.test(f));

describe("ADRs", () => {
  it("numbers are consecutive from 0001", () => {
    const nums = adrs.map((f) => Number(f.slice(0, 4))).sort((a, b) => a - b);
    nums.forEach((n, i) => expect(n).toBe(i + 1));
  });

  it.each(adrs)("%s has status, date, owner, related and the three sections", (file) => {
    const text = read(`docs/adr/${file}`);
    expect(text).toMatch(new RegExp(`^# ADR ${file.slice(0, 4)}: .+`, "m"));
    expect(text).toMatch(/^- \*\*Status:\*\* (Accepted|Proposed|Superseded|Rejected)/m);
    expect(text).toMatch(/^- \*\*Date:\*\* \d{4}-\d{2}-\d{2}$/m);
    expect(text).toMatch(/^- \*\*Owner:\*\* \S+/m);
    expect(text).toMatch(/^- \*\*Related:\*\* .+/m);
    for (const h of ["## Context", "## Decision", "## Consequences"]) expect(text).toContain(h);
  });

  it("every ADR appears in the index with its own status", () => {
    const index = read("docs/adr/README.md");
    for (const file of adrs) {
      const status = /^- \*\*Status:\*\* (\w+)/m.exec(read(`docs/adr/${file}`))?.[1];
      const row = index.split("\n").find((l) => l.includes(`(${file})`));
      expect(row, `${file} missing from docs/adr/README.md`).toBeTruthy();
      expect(row).toContain(`| ${status} |`);
    }
  });
});

describe("cost labeling", () => {
  const cost = read("docs/COST.md");
  const figureRows = ((cost.split("## Figures")[1] ?? "").split("## Controls")[0] ?? "")
    .split("\n")
    .filter((l) => l.startsWith("|") && /\$\d/.test(l) && !l.startsWith("| Control"));

  it("labels every row with a dollar figure", () => {
    expect(figureRows.length).toBeGreaterThan(20);
    for (const row of figureRows) {
      expect(row, row).toMatch(/\| (Verified \d{4}-\d{2}-\d{2}|Assumption|Not measured) \|/);
    }
  });

  it("gives every Verified row an https source link", () => {
    for (const row of figureRows.filter((r) => r.includes("| Verified "))) {
      expect(row, row).toMatch(/\]\(https:\/\/[^)]+\)/);
    }
  });

  it("ends every Verified row with the date it was retrieved", () => {
    for (const row of figureRows.filter((r) => r.includes("| Verified "))) {
      const status = /\| Verified (\d{4}-\d{2}-\d{2}) \|/.exec(row)?.[1];
      expect(row, row).toMatch(new RegExp(`\\| ${status} \\|$`));
    }
  });

  it("covers the services the plan depends on", () => {
    for (const item of [
      "Nova 2 Lite",
      "Claude Haiku 4.5",
      "Claude Sonnet 4.5",
      "Polly Standard",
      "Polly Neural",
      "Lambda compute",
      "S3 Standard storage",
      "DynamoDB on-demand write",
      "Fargate vCPU",
      "Vercel Pro",
    ]) {
      expect(
        figureRows.some((r) => r.includes(item)),
        item,
      ).toBe(true);
    }
  });

  it("uses one label vocabulary", () => {
    expect(cost).not.toMatch(/\bAssumed\b|Not verified/);
  });

  it("keeps Bedrock per-token prices in docs/COST.md only", () => {
    for (const rel of [".kiro/steering/aws.md", ".kiro/specs/ghost-narrator/design.md"]) {
      expect(read(rel)).not.toMatch(/Bedrock[^\n]{0,80}\$\d/);
    }
  });
});

describe("cross-document facts", () => {
  const files = [
    "README.md",
    "docs/SUBMISSION-CHECKLIST.md",
    "docs/GATE.md",
    ".kiro/steering/product.md",
    ".kiro/steering/aws.md",
    "docs/RUNBOOK.md",
    "docs/adr/0008-hosting-until-judging-ends.md",
  ];

  it("uses one deadline and one judging end date", () => {
    for (const rel of files) {
      const text = read(rel);
      const deadlines = [...text.matchAll(/deadline[^.\n]{0,40}?(2026-12-\d{2})/gi)].map(
        (m) => m[1],
      );
      for (const d of deadlines) expect(d, `${rel} deadline`).toBe("2026-12-04");
      const ends = [...text.matchAll(/judging[^.\n]{0,60}?(2027-\d{2}-\d{2})/gi)].map((m) => m[1]);
      for (const d of ends) expect(d, `${rel} judging end`).toBe("2027-01-29");
    }
  });

  it("states the deadline time as 2:00 PM PT wherever a time is given", () => {
    for (const rel of files) {
      for (const m of read(rel).matchAll(/2026-12-04[^.\n]{0,20}?(\d{1,2}:\d{2} (?:AM|PM) PT)/g)) {
        expect(m[1], rel).toBe("2:00 PM PT");
      }
    }
  });

  it("gate thresholds in GATE.md match the strategy scorecard", () => {
    const gate = read("docs/GATE.md");
    const strategy = read("docs/strategy/KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md");
    expect(gate).toMatch(/under 5 minutes/);
    expect(strategy).toMatch(/under 5 minutes/);
    expect(gate).toMatch(/At least 20 cues/);
    expect(strategy).toMatch(/At least 20 drafted cues/);
    expect(gate).toMatch(/60%/);
    expect(gate).toMatch(/15%/);
    expect(strategy).toMatch(/at least 60% usable/i);
    expect(strategy).toMatch(/at most 15%/i);
    expect(gate).toMatch(/90% of words exact, on at least 8 title cards/);
    expect(strategy).toMatch(/90% of words exact on at least 8 cards/);
    expect(gate).toMatch(/10,000 fast-check runs/);
    expect(strategy).toMatch(/10,000 runs/);
  });

  it("GATE.md cites only npm scripts that exist or are labeled Planned", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    for (const m of read("docs/GATE.md").matchAll(/npm run ([\w:-]+)(.{0,160})/g)) {
      const known = (m[1] as string) in pkg.scripts;
      expect(known || /Planned/.test(m[0]), `npm run ${m[1]} is neither real nor Planned`).toBe(
        true,
      );
    }
  });

  it("every doc that cites an npm script names one that exists or is Planned", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    for (const rel of [
      "README.md",
      "docs/TESTING.md",
      "CONTRIBUTING.md",
      "docs/SUBMISSION-CHECKLIST.md",
    ]) {
      for (const m of read(rel).matchAll(/`npm run ([\w:-]+)`([^\n]{0,120})/g)) {
        const ok = (m[1] as string) in pkg.scripts || /Planned/.test(m[0]);
        expect(ok, `${rel}: npm run ${m[1]}`).toBe(true);
      }
    }
  });
});

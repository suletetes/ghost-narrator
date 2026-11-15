import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const kiro = path.join(root, ".kiro");

function read(rel: string): string {
  return readFileSync(path.join(root, rel), "utf8");
}

function frontMatter(text: string): Record<string, string> | null {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  const out: Record<string, string> = {};
  for (const line of (m[1] as string).split("\n")) {
    const kv = /^(\w+):\s*(.*)$/.exec(line);
    if (kv) out[kv[1] as string] = (kv[2] as string).replace(/^"(.*)"$/, "$1");
  }
  return out;
}

const steeringFiles = readdirSync(path.join(kiro, "steering")).filter((f) => f.endsWith(".md"));
const agentFiles = readdirSync(path.join(kiro, "agents")).filter((f) => f.endsWith(".md"));

describe("steering files", () => {
  it.each(steeringFiles)("%s has valid inclusion front matter", (file) => {
    const fm = frontMatter(read(`.kiro/steering/${file}`));
    expect(fm, "front matter missing").not.toBeNull();
    expect(["always", "fileMatch", "manual"]).toContain(fm?.inclusion);
    if (fm?.inclusion === "fileMatch") {
      const pattern = fm.fileMatchPattern ?? "";
      expect(pattern, "fileMatch needs fileMatchPattern").toBeTruthy();
      const braces = (pattern.match(/{/g) ?? []).length;
      expect(braces).toBe((pattern.match(/}/g) ?? []).length);
    }
  });

  it.each(steeringFiles)("%s links only to files that exist", (file) => {
    const text = read(`.kiro/steering/${file}`);
    const refs = [
      ...text.matchAll(
        /`((?:docs|ghost-narrator-ui|\.kiro|scripts|evidence)\/[\w./-]+\.(?:md|css|mjs|json))`/g,
      ),
    ];
    for (const m of refs) {
      expect(existsSync(path.join(root, m[1] as string)), `${m[1]} does not exist`).toBe(true);
    }
  });

  it("keeps the claim sentence identical in product.md and the umbrella requirements", () => {
    const product = read(".kiro/steering/product.md");
    const claim = /> (No description is ever scheduled[^\n]+)/.exec(product);
    expect(claim).not.toBeNull();
    const reqs = read(".kiro/specs/ghost-narrator/requirements.md");
    expect(reqs).toContain(claim?.[1] as string);
  });

  it("never states the unscoped talks-over claim", () => {
    for (const f of steeringFiles) {
      expect(read(`.kiro/steering/${f}`)).not.toMatch(/never talks over the actors/i);
    }
  });

  it("security steering keeps video-derived text as data", () => {
    const sec = read(".kiro/steering/security.md");
    expect(sec).toMatch(/data, never instructions/);
    expect(sec).toMatch(/no tools/i);
  });
});

describe("agents", () => {
  it("finds six agents", () => {
    expect(agentFiles.length).toBe(6);
  });

  it.each(agentFiles)(
    "%s is advisory, read-only and writes under its own evidence folder",
    (file) => {
      const text = read(`.kiro/agents/${file}`);
      const slug = file.replace(/\.md$/, "");
      expect(text).toMatch(/^\*\*Mode:\*\* Advisory and read-only\./m);
      expect(text).toContain(`evidence/${slug}/<timestamp>-<topic>.md`);
      for (const h of [
        "## Purpose",
        "## Responsibilities",
        "## Input",
        "## Output",
        "## Human checkpoint",
        "## Constraints",
      ]) {
        expect(text, `${h} missing`).toContain(h);
      }
      expect(text).toContain(".kiro/steering/honesty.md");
      expect(text).toContain(".kiro/steering/writing-style.md");
    },
  );

  it.each(agentFiles)("%s does not claim to write or change source", (file) => {
    const text = read(`.kiro/agents/${file}`);
    const resp = text.split("## Responsibilities")[1]?.split("## Input")[0] ?? "";
    expect(resp).not.toMatch(/^\d+\.\s+(Write|Edit|Modify|Delete|Apply|Commit)\b/im);
  });

  it("lists every agent in crew.md and links resolve", () => {
    const crew = read(".kiro/crew.md");
    for (const f of agentFiles) expect(crew).toContain(`agents/${f}`);
    for (const m of crew.matchAll(/\]\((agents\/[\w-]+\.md)\)/g)) {
      expect(existsSync(path.join(kiro, m[1] as string))).toBe(true);
    }
  });

  it("crew.md says no agent approves a cue or publishes", () => {
    expect(read(".kiro/crew.md")).toMatch(
      /No agent approves a cue, applies a change or publishes an export/,
    );
  });

  it("hooks reference only agents that exist", () => {
    const hooksDir = path.join(kiro, "hooks");
    for (const f of readdirSync(hooksDir)) {
      const prompt = (
        JSON.parse(readFileSync(path.join(hooksDir, f), "utf8")) as { then: { prompt: string } }
      ).then.prompt;
      for (const m of prompt.matchAll(/\b([a-z]+(?:-[a-z]+)+) agent\b/g)) {
        expect(agentFiles, `${m[1]} agent missing`).toContain(`${m[1]}.md`);
      }
    }
  });
});

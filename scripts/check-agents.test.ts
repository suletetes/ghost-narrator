import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Shape source: https://kiro.dev/docs/custom-agents/configuration-reference/
// (fields name, description, prompt, tools, permissions.rules, resources).

type Rule = { capability: string; match: string[]; exclude?: string[]; effect: string };
type Agent = {
  name: string;
  description: string;
  prompt: string;
  tools: string[];
  permissions: { rules: Rule[] };
  resources: string[];
};

const root = path.resolve(__dirname, "..");
const dir = path.join(root, ".kiro", "agents");
const cards = readdirSync(dir)
  .filter((f) => f.endsWith(".md"))
  .map((f) => f.slice(0, -3));
const agents = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((file) => ({
    file,
    data: JSON.parse(readFileSync(path.join(dir, file), "utf8")) as Agent,
  }));

const EFFECTS = ["allow", "ask", "deny"];
const CAPABILITIES = ["fs_read", "fs_write", "shell", "web_fetch", "web_search", "mcp", "subagent"];

describe("kiro custom agent definitions", () => {
  it("has one definition per Markdown card", () => {
    expect(cards.length).toBeGreaterThan(0);
    expect(agents.map((a) => a.file).sort()).toEqual(cards.map((c) => `ghost-${c}.json`).sort());
  });

  it.each(agents)("$file has the documented Kiro agent shape", ({ file, data }) => {
    const card = file.replace(/^ghost-/, "").replace(/\.json$/, "");
    expect(data.name).toBe(`ghost-${card}`);
    expect(data.description.length).toBeGreaterThan(20);
    expect(data.prompt).toBe(`file://./${card}.md`);
    expect(existsSync(path.join(dir, `${card}.md`))).toBe(true);
    expect(Array.isArray(data.tools)).toBe(true);
    expect(Array.isArray(data.resources)).toBe(true);
    for (const r of data.resources) expect(r.startsWith("file://")).toBe(true);
    for (const rule of data.permissions.rules) {
      expect(CAPABILITIES).toContain(rule.capability);
      expect(EFFECTS).toContain(rule.effect);
      expect(rule.match.length).toBeGreaterThan(0);
    }
  });

  it.each(agents)(
    "$file is advisory: no shell and writes only under its evidence folder",
    ({ file, data }) => {
      const card = file.replace(/^ghost-/, "").replace(/\.json$/, "");
      expect(data.tools).not.toContain("shell");
      expect(data.tools).not.toContain("*");
      const allows = data.permissions.rules.filter((r) => r.effect === "allow");
      for (const r of allows) {
        expect(r.capability).toBe("fs_write");
        expect(r.match).toEqual([`evidence/${card}/**`]);
      }
      const deny = data.permissions.rules.find(
        (r) => r.effect === "deny" && r.capability === "fs_write",
      );
      expect(deny?.match).toEqual(["**"]);
      expect(deny?.exclude).toEqual([`evidence/${card}/**`]);
    },
  );
});

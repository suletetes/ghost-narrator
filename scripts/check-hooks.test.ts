import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

const root = path.resolve(__dirname, "..");
const hooksDir = path.join(root, ".kiro", "hooks");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
  scripts: Record<string, string>;
};

const hookFiles = readdirSync(hooksDir).filter((f) => f.endsWith(".kiro.hook"));
const hooks = hookFiles.map((file) => ({
  file,
  data: JSON.parse(readFileSync(path.join(hooksDir, file), "utf8")) as Json,
}));

describe("kiro hooks", () => {
  it("finds the hook files", () => {
    expect(hooks.length).toBeGreaterThan(0);
  });

  it.each(hooks)("$file has the real Kiro hook shape", ({ data }) => {
    expect(typeof data.enabled).toBe("boolean");
    expect(typeof data.name).toBe("string");
    expect(data.name.length).toBeGreaterThan(0);
    expect(typeof data.description).toBe("string");
    expect(data.version).toBe("1");
    expect(["fileEdited", "fileCreated", "fileDeleted"]).toContain(data.when.type);
    expect(Array.isArray(data.when.patterns)).toBe(true);
    expect(data.when.patterns.length).toBeGreaterThan(0);
    for (const p of data.when.patterns) expect(typeof p).toBe("string");
    expect(data.then.type).toBe("askAgent");
    expect(typeof data.then.prompt).toBe("string");
    expect(data.then.prompt.length).toBeGreaterThan(20);
    expect(typeof data.workspaceFolderName).toBe("string");
  });

  it("uses unique hook names", () => {
    const names = hooks.map((h) => h.data.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(hooks)("$file only runs npm scripts that exist", ({ data }) => {
    const prompt: string = data.then.prompt;
    const stripped = prompt.replace(/Planned:[^.]*\./g, "");
    const runs = [...stripped.matchAll(/npm (?:run )?([a-z][\w:-]*)/g)];
    for (const m of runs) {
      const name = m[1] as string;
      const builtin = name === "test";
      expect(builtin || name in pkg.scripts, `${name} missing in package.json`).toBe(true);
    }
  });

  it.each(hooks)("$file references files that exist", ({ data }) => {
    const prompt: string = data.then.prompt;
    const refs = [...prompt.matchAll(/(?:\.kiro\/steering|ghost-narrator-ui)\/[\w./-]+\.md/g)];
    for (const m of refs) {
      expect(existsSync(path.join(root, m[0])), `${m[0]} does not exist`).toBe(true);
    }
  });

  it.each(hooks)("$file has no destructive commands", ({ data }) => {
    expect(data.then.prompt).not.toMatch(/\brm\s+-|git\s+(reset|clean|push)|--force|--no-verify/);
  });

  it("marks hooks that run a missing npm script as Planned", () => {
    for (const { file, data } of hooks) {
      const prompt: string = data.then.prompt;
      const named = [...prompt.matchAll(/npm (?:run )?([a-z][\w:-]*)/g)].map((m) => m[1] as string);
      const missing = named.filter((name) => name !== "test" && !(name in pkg.scripts));
      if (missing.length > 0) {
        expect(prompt, `${file} runs missing ${missing.join(", ")}`).toMatch(/Planned/);
        expect(data.description, file).toMatch(/Planned/);
      }
    }
  });
});

describe("mcp.json", () => {
  const raw = readFileSync(path.join(root, ".kiro", "settings", "mcp.json"), "utf8");
  const mcp = JSON.parse(raw) as { mcpServers: Record<string, Json> };

  it("has the real mcpServers shape", () => {
    expect(Object.keys(mcp.mcpServers).length).toBeGreaterThan(0);
    for (const [name, s] of Object.entries(mcp.mcpServers)) {
      expect(typeof s.command, name).toBe("string");
      expect(Array.isArray(s.args), name).toBe(true);
      expect(typeof s.env, name).toBe("object");
      expect(typeof s.disabled, name).toBe("boolean");
      expect(Array.isArray(s.autoApprove), name).toBe(true);
    }
  });

  it("holds no secrets", () => {
    expect(raw).not.toMatch(/AKIA[0-9A-Z]{16}/);
    expect(raw).not.toMatch(/(secret|token|password|api[_-]?key)\s*"?\s*[:=]\s*"[^"]+"/i);
    for (const s of Object.values(mcp.mcpServers)) {
      for (const [k, v] of Object.entries(s.env as Record<string, string>)) {
        expect(k).toMatch(/^[A-Z][A-Z0-9_]*$/);
        expect(v, `${k} must be empty, values come from the environment`).toBe("");
      }
      for (const a of s.args as string[]) expect(a).not.toMatch(/=.{8,}|^--(key|token|secret)/i);
    }
  });

  it("pins every npx package to an exact version", () => {
    for (const [name, s] of Object.entries(mcp.mcpServers)) {
      if (s.command !== "npx") continue;
      const pkgArg = (s.args as string[]).find((x) => !x.startsWith("-")) as string;
      expect(pkgArg, name).toMatch(/^@?[\w./-]+@\d+\.\d+\.\d+$/);
    }
  });

  it("starts the projectionist server through the wrapper that builds it, or keeps it disabled", () => {
    const p = mcp.mcpServers["projectionist"];
    if (p && !existsSync(path.join(root, "mcp", "projectionist", "dist", "index.js"))) {
      const wrapper = (p.args as string[])[0] ?? "";
      const builds =
        wrapper === "scripts/start-projectionist.mjs" && existsSync(path.join(root, wrapper));
      expect(builds || p.disabled === true).toBe(true);
    }
  });
});

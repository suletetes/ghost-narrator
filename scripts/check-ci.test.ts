import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const read = (rel: string): string => readFileSync(path.join(root, rel), "utf8");

/** Source files that a tsconfig type-checks, relative to the repository root. */
function typecheckedFiles(tsconfig: string): Set<string> {
  const abs = path.join(root, tsconfig);
  const { config } = ts.readConfigFile(abs, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, path.dirname(abs));
  return new Set(parsed.fileNames.map((f) => path.relative(root, f).split(path.sep).join("/")));
}

/** npm lines inside fenced code blocks, with any trailing comment removed. */
function fencedNpmCommands(markdown: string): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) inFence = !inFence;
    else if (inFence && /^\s*npm /.test(line)) out.push(line.replace(/#.*$/, "").trim());
  }
  return out;
}

/** Installs are setup, not gates. */
const isGate = (cmd: string): boolean => !/^npm (install|ci)\b/.test(cmd);

const ciCommands = [...read(".github/workflows/ci.yml").matchAll(/^\s+run:\s*(npm .+)$/gm)]
  .map((m) => (m[1] as string).trim())
  .filter(isGate);
const rootScripts = JSON.parse(read("package.json")).scripts as Record<string, string>;

describe("typecheck coverage", () => {
  it("type-checks scripts/ and vitest.config.ts from the typecheck script", () => {
    expect(rootScripts.typecheck).toContain("tsc -p scripts/tsconfig.json");
    const covered = typecheckedFiles("scripts/tsconfig.json");
    const files = readdirSync(path.join(root, "scripts"))
      .filter((f) => f.endsWith(".ts"))
      .map((f) => `scripts/${f}`);
    expect(files.length).toBeGreaterThan(0);
    for (const f of [...files, "vitest.config.ts"]) {
      expect(covered.has(f), `${f} is not type-checked`).toBe(true);
    }
  });
});

describe("CI parity", () => {
  it("runs every gate that the contributor docs list", () => {
    for (const rel of ["CONTRIBUTING.md", "IMPLEMENT.md", "README.md"]) {
      for (const cmd of fencedNpmCommands(read(rel)).filter(isGate)) {
        expect(ciCommands, `${rel} lists "${cmd}", which ci.yml does not run`).toContain(cmd);
      }
    }
  });

  it("names every CI gate in the pull request checklist", () => {
    const template = read(".github/PULL_REQUEST_TEMPLATE.md");
    for (const cmd of ciCommands) {
      expect(template, `pull request template lacks \`${cmd}\``).toContain(`\`${cmd}\``);
    }
  });

  it("runs only npm scripts that exist", () => {
    for (const cmd of ciCommands) {
      const m = /^npm run ([\w:-]+)(?: -w (\S+))?/.exec(cmd);
      if (!m) continue;
      const name = m[1] as string;
      const workspace = m[2];
      const scripts = workspace
        ? (JSON.parse(read(`${workspace}/package.json`)).scripts as Record<string, string>)
        : rootScripts;
      expect(name in scripts, `ci.yml runs "${cmd}" but ${name} is not defined`).toBe(true);
    }
  });
});

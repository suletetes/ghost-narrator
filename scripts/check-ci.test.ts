import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { ESLint } from "eslint";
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

/** TypeScript files under a folder, relative to the repository root. */
function tsFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string): void => {
    for (const entry of readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const child = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else if (entry.name.endsWith(".ts")) out.push(child);
    }
  };
  walk(dir);
  return out;
}

describe("CI build order", () => {
  it("builds the projectionist server before the test step", () => {
    const steps = read(".github/workflows/ci.yml")
      .split(/^\s+- name:/m)
      .slice(1);
    const index = (pattern: RegExp): number => steps.findIndex((s) => pattern.test(s));
    const build = index(/run:\s*npm run build -w mcp\/projectionist\b/);
    const test = index(/run:\s*npm test\b/);
    expect(build, "ci.yml has no projectionist build step").toBeGreaterThan(-1);
    expect(test, "ci.yml has no test step").toBeGreaterThan(-1);
    expect(build, "the projectionist build must run before npm test").toBeLessThan(test);
  });
});

describe("lint scope", () => {
  it("ignores local agent task folders, which hold checkouts and logs", async () => {
    const eslint = new ESLint();
    expect(
      await eslint.isPathIgnored(".agents/tasks/example/clean-clone/apps/booth/app/page.tsx"),
    ).toBe(true);
  });
});

describe("browser measurement routes", () => {
  // The route that is meant to be a 404.
  const EXPECTED_NOT_FOUND = "/this-route-does-not-exist";

  it.each(["scripts/measure-responsive.mjs", "scripts/measure-focus.mjs"])(
    "%s visits only Booth pages that exist",
    (rel) => {
      const block = /const ROUTES = \[([\s\S]*?)\];/.exec(read(rel))?.[1] ?? "";
      const routes = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1] as string);
      expect(routes.length).toBeGreaterThan(0);
      for (const route of routes.filter((r) => r !== EXPECTED_NOT_FOUND)) {
        const page = route === "/" ? "page.tsx" : `${route.slice(1)}/page.tsx`;
        expect(
          existsSync(path.join(root, "apps/booth/app", page)),
          `${rel} visits ${route}, which has no page in apps/booth/app`,
        ).toBe(true);
      }
    },
  );
});

describe("typecheck coverage", () => {
  it("type-checks the infra test files through infra/tsconfig.json", () => {
    const covered = typecheckedFiles("infra/tsconfig.json");
    const files = tsFiles("infra/test");
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(covered.has(f), `${f} is not type-checked`).toBe(true);
  });

  it("type-checks the worker test files through worker/tsconfig.json", () => {
    const covered = typecheckedFiles("worker/tsconfig.json");
    const files = tsFiles("worker/test");
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(covered.has(f), `${f} is not type-checked`).toBe(true);
  });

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

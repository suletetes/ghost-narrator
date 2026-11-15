// Starts the Projectionist MCP server. Builds mcp/projectionist/dist/index.js first when it is missing,
// so a fresh clone works without a manual build step (`dist` is build output and is not committed).
// stdout carries the MCP protocol, so every message from this script goes to stderr.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DIST = join(ROOT, "mcp", "projectionist", "dist", "index.js");

/** Runs `build` once when `dist` is missing. Returns true when a build ran. */
export function ensureBuilt({ exists = existsSync, build = runBuild, dist = DIST } = {}) {
  if (exists(dist)) return false;
  process.stderr.write("projectionist: dist is missing, building it once.\n");
  build();
  if (!exists(dist)) throw new Error("The build finished but dist/index.js does not exist.");
  return true;
}

function runBuild() {
  // Fixed arguments, no user input. npm is a .cmd file on Windows, which needs a shell.
  const result = spawnSync(
    "npm",
    ["run", "build", "--workspace", "@ghost-narrator/projectionist"],
    {
      cwd: ROOT,
      shell: process.platform === "win32",
      stdio: ["ignore", 2, 2],
    },
  );
  if (result.status !== 0) throw new Error("The projectionist build failed.");
}

function main() {
  try {
    ensureBuilt();
  } catch (error) {
    process.stderr.write(
      `projectionist: ${error instanceof Error ? error.message : "build failed"}\n`,
    );
    process.exit(1);
  }
  const child = spawn(process.execPath, [DIST], { cwd: process.cwd(), stdio: "inherit" });
  child.on("exit", (code) => process.exit(code ?? 1));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

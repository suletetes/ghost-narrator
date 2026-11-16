// Starts the Booth in mock mode: sample projects in every state, no AWS. Development only.
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Run from the repo root, so the script works from the root and from apps/booth.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const child = spawn("npm", ["--workspace", "@ghost-narrator/booth", "run", "dev"], {
  cwd: root,
  stdio: "inherit",
  shell: true,
  env: { ...process.env, BOOTH_MOCK: "1", NODE_ENV: "development" },
});
child.on("exit", (code) => process.exit(code ?? 0));

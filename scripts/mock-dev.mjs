// Starts the Booth in mock mode: sample projects in every state, no AWS. Development only.
import { spawn } from "node:child_process";

const child = spawn("npm", ["--workspace", "@ghost-narrator/booth", "run", "dev"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, BOOTH_MOCK: "1", NODE_ENV: "development" },
});
child.on("exit", (code) => process.exit(code ?? 0));

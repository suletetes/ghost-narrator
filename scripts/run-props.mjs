// Runs the gate G4 property tests (P1, P2, P7) at 10000 runs with seed 20261113.
// A script instead of `FC_NUM_RUNS=... vitest` in package.json, because that prefix syntax fails in
// Windows shells. FC_NUM_RUNS and FC_SEED from the caller still win.
import { spawnSync } from "node:child_process";
import { fileURLToPath, URL } from "node:url";

const vitestBin = fileURLToPath(new URL("../node_modules/vitest/vitest.mjs", import.meta.url));
const env = { FC_NUM_RUNS: "10000", FC_SEED: "20261113", ...process.env };
const result = spawnSync(
  process.execPath,
  [vitestBin, "--run", "core/test/properties.test.ts", "-t", "P1|P2|P7"],
  { stdio: "inherit", env },
);
process.exit(result.status ?? 1);

#!/usr/bin/env node
// Emergency cost brake. Sets DAILY_GENERATION_CAP in Vercel Production and redeploys the Booth,
// which stops paid generation while keeping the read-only UI and demo online.
// Requires the Vercel CLI to be authenticated as someone with project access.
//
//   node scripts/cost-kill-switch.mjs --stop --confirm
//   node scripts/cost-kill-switch.mjs --restore --confirm        # back to 20
//   node scripts/cost-kill-switch.mjs --set 5 --confirm          # custom ceiling
//
// The value is passed on stdin, never in argv or printed. Verify afterwards with a logged-out
// GET of the app and one POST that should be rejected with E_RATE_LIMITED.
import { execFileSync } from "node:child_process";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const valueOf = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

const stop = flag("--stop");
const restore = flag("--restore");
const custom = valueOf("--set");
const confirmed = flag("--confirm");

if (!confirmed) {
  console.error("Refusing to change production without --confirm. See the header of this file.");
  process.exit(1);
}
if ([stop, restore, Boolean(custom)].filter(Boolean).length !== 1) {
  console.error("Choose exactly one of --stop, --restore, --set <n>.");
  process.exit(1);
}

const cap = stop ? "0" : restore ? "20" : custom;
if (!/^\d+$/.test(cap ?? "")) {
  console.error("--set needs a non-negative integer.");
  process.exit(1);
}

console.log(`Setting Production DAILY_GENERATION_CAP to ${cap} (value not printed by Vercel).`);
execFileSync("vercel", ["env", "add", "DAILY_GENERATION_CAP", "production", "--force"], {
  stdio: "inherit",
  input: `${cap}\n`,
});
execFileSync("vercel", ["--prod", "--yes"], { stdio: "inherit" });
console.log(`Done. Cap is now ${cap}. Restore with --restore --confirm.`);

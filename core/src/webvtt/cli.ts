import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { validateVtt } from "./validate.ts";

// Entry for `npm run validate:vtt -- <file>`. Exit 0 for a valid file, 1 for an invalid one, 2 for bad usage.
// A relative path is resolved against INIT_CWD so the script works whether it runs from the repo root or the workspace.
const arg = process.argv[2];
if (!arg) {
  console.error("usage: validate:vtt <file.vtt>");
  process.exit(2);
}
const file = isAbsolute(arg) ? arg : resolve(process.env.INIT_CWD ?? process.cwd(), arg);
const result = validateVtt(readFileSync(file, "utf8"));
if (result.ok) {
  console.log(`${arg}: valid, ${result.value.cueCount} cue(s)`);
} else {
  console.error(`${arg}: ${result.error.message}`);
  process.exit(1);
}

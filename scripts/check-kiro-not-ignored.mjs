#!/usr/bin/env node
// Fails if the .kiro directory is missing or ignored by git.
// Hackathon rule: /.kiro must exist at the repo root and must not be gitignored.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Entries in a .gitignore text that would hide .kiro. */
export function gitignoreMentionsKiro(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && !line.startsWith("!"))
    .filter((line) => /^\/?\.kiro(\/|\/\*\*|\*)?$/.test(line) || line === "/.*" || line === ".*");
}

/**
 * @param {string} root
 * @returns {string[]} problems, empty when healthy
 */
export function checkKiro(root) {
  const problems = [];
  const kiroDir = path.join(root, ".kiro");
  if (!existsSync(kiroDir) || !statSync(kiroDir).isDirectory()) {
    problems.push(".kiro directory is missing at the repo root");
  }

  const gitignorePath = path.join(root, ".gitignore");
  if (existsSync(gitignorePath)) {
    for (const entry of gitignoreMentionsKiro(readFileSync(gitignorePath, "utf8"))) {
      problems.push(`.gitignore contains "${entry}" which hides .kiro`);
    }
  }

  try {
    const out = execFileSync("git", ["check-ignore", "-v", ".kiro/probe"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (out) problems.push(`git ignores .kiro: ${out}`);
  } catch {
    // exit code 1 means "not ignored" (healthy); other failures mean no git repo, skip
  }
  return problems;
}

function main() {
  const problems = checkKiro(process.cwd());
  for (const p of problems) console.error(p);
  if (problems.length > 0) process.exit(1);
  console.log("kiro:check passed.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}

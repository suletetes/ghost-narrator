#!/usr/bin/env node
/* global fetch */
// Fills evidence/gate/g2/ratings.csv with live-drafted cues from a project.
// The project is session-owned, so this runs inside an authenticated browser context.
// Only the rating and note columns are left for the human rater.
// Usage: node scripts/build-g2-template.mjs <projectId> [inviteCode]
import { writeFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";

const pid = process.argv[2];
const invite = process.argv[3] ?? process.env.JUDGE_INVITE_CODE;
if (!pid || !invite) {
  console.error("Usage: node scripts/build-g2-template.mjs <projectId> [inviteCode]");
  process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("https://ghost-narrator.vercel.app/app", { waitUntil: "domcontentloaded" });
await page.evaluate(async (code) => {
  await fetch("/api/session/invite", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ inviteCode: code }),
  });
}, invite);
const j = await page.evaluate(async (id) => {
  const r = await fetch("/api/projects/" + id);
  if (!r.ok) throw new Error("project fetch failed: " + r.status);
  return await r.json();
}, pid);
await browser.close();

const cues = j.cues || [];
if (cues.length === 0) throw new Error("no cues in project");
const esc = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
const rows = cues.map((c) =>
  [esc(c.id), Math.round(c.anchor ?? 0), esc(c.text), "rating", ""].join(","),
);
const out = ["cue_id,start_ms,draft_text,rating,note", ...rows].join("\n") + "\n";
mkdirSync("evidence/gate/g2", { recursive: true });
writeFileSync("evidence/gate/g2/ratings.csv", out);
console.log(`wrote ${cues.length} cues to evidence/gate/g2/ratings.csv`);

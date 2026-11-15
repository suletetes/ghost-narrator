#!/usr/bin/env node
// Builds the Ghost Narrator architecture diagrams as SVG (docs/diagrams/svg/*.svg).
// Run from the repository root:  node docs/diagrams/build.mjs
// Each diagram names the source file it describes in its comment. Labels contain no dashes.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { diagram } from "./svgkit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "svg");

const icon = (x, y, glyph, tone, label, tip) => ({
  kind: "icon",
  x,
  y,
  icon: glyph,
  tone,
  label,
  tip,
});
const card = (x, y, w, h, label, opts = {}) => ({ kind: "card", x, y, w, h, label, ...opts });
const PROC = {};
const CHECK = { fill: "#ecfdf5", stroke: "#15803d" };
const GATE = { fill: "#fef2f2", stroke: "#b91c1c" };
const DB = { fill: "#e0e8ff", stroke: "#3b48cc" };
const STO = { fill: "#e2f2e0", stroke: "#3f8624" };
const COMP = { fill: "#fde7c7", stroke: "#ed7100" };
const SEC = { fill: "#fde8ec", stroke: "#dd344c" };

// 01. System overview. Source: docs/ARCHITECTURE.md, apps/booth/lib, worker/src/lambda.ts.
const d01 = () =>
  diagram({
    id: "d01",
    title: "Ghost Narrator system overview",
    width: 1200,
    height: 860,
    desc: "The describer uses the Booth on Vercel. The Booth reads and writes an AWS table, signs links to a private media bucket, and starts the worker container. The worker calls Bedrock and Polly. Local tools lint markup and call frame tools.",
    clusters: [
      { x: 300, y: 110, w: 230, h: 200, title: "Vercel" },
      { x: 580, y: 80, w: 560, h: 620, title: "AWS account" },
      { x: 300, y: 520, w: 230, h: 270, title: "Local tools" },
    ],
    nodes: {
      describer: icon(120, 220, "user", "client", "Describer", "Describer reviews cues"),
      developer: icon(120, 640, "user", "client", "Developer or agent", "Runs the local tools"),
      booth: icon(
        415,
        210,
        "monitor",
        "client",
        "Booth studio\nNext.js and API routes",
        "Booth studio on Vercel",
      ),
      media: icon(860, 150, "bucket", "storage", "Media bucket\nprivate", "Private S3 bucket"),
      table: icon(
        860,
        300,
        "table",
        "database",
        "App table\nprojects, cues, decisions",
        "DynamoDB single table",
      ),
      worker: icon(
        680,
        430,
        "gear",
        "compute",
        "Worker\nLambda with ffmpeg",
        "Analysis worker container",
      ),
      vision: icon(860, 530, "brain", "ai", "Bedrock\nvision and critic", "Amazon Bedrock"),
      voice: icon(860, 660, "speech", "ai", "Polly\nNeural voices", "Amazon Polly"),
      usher: icon(415, 590, "terminal", "tool", "Usher CLI\nvideo lint", "Usher command line"),
      mcp: icon(
        415,
        690,
        "terminal",
        "tool",
        "Projectionist MCP\nframe tools",
        "Projectionist MCP server",
      ),
    },
    edges: {
      e1: { from: "describer", to: "booth", label: "reviews cues", mode: "h" },
      e2: { from: "booth", to: "media", label: "presigned upload and download", dy: -18 },
      e3: { from: "booth", to: "table", label: "reads and writes" },
      e4: { from: "booth", to: "worker", label: "starts stages", style: "async", dx: -40 },
      e5: { from: "worker", to: "media", label: "frames, audio, exports", dx: 40 },
      e6: { from: "worker", to: "table", label: "stage records" },
      e7: { from: "worker", to: "vision", label: "drafts, critic, OCR" },
      e8: { from: "worker", to: "voice", label: "cue audio" },
      e9: { from: "developer", to: "usher", label: "lints markup", mode: "h" },
      e10: { from: "developer", to: "mcp", label: "calls tools", style: "async", mode: "h" },
      e11: {
        from: "mcp",
        to: "worker",
        label: "frames and OCR",
        style: "async",
        mode: "h",
        dy: -30,
      },
    },
  });

// 02. Analysis pipeline. Source: worker/src/handler.ts stage order (design 2.3), worker/src/lambda.ts.
const d02 = () => {
  const stages = [
    ["s1", "1 probe", "ffprobe metadata"],
    ["s2", "2 shots", "ffmpeg scene cuts"],
    ["s3", "3 title cards", "black spans, luma, OCR"],
    ["s4", "4 speech map", "silencedetect"],
    ["s5", "5 drafts", "keyframe per shot"],
    ["s6", "6 critic", "length and speculation"],
    ["s7", "7 measure", "render and measure audio"],
    ["s8", "8 schedule", "core scheduler"],
  ];
  const nodes = {
    booth: icon(110, 280, "monitor", "client", "Booth\nanalyze route", "Booth starts analysis"),
  };
  stages.forEach(([id, t, s], i) => {
    nodes[id] = card(300 + i * 160, 280, 140, 74, `${t}\n${s}`, COMP);
  });
  nodes.media = icon(
    1000,
    110,
    "bucket",
    "storage",
    "Media bucket\nframes, cache, audio",
    "Private S3 bucket",
  );
  nodes.voice = icon(1420, 140, "speech", "ai", "Polly", "Amazon Polly");
  nodes.vision = icon(820, 450, "brain", "ai", "Bedrock\nConverse", "Amazon Bedrock");
  nodes.table = icon(
    1300,
    450,
    "table",
    "database",
    "DynamoDB\nstage records and cues",
    "DynamoDB",
  );
  const edges = { a0: { from: "booth", to: "s1", label: "async invoke" } };
  for (let i = 0; i < 7; i++) edges[`c${i}`] = { from: stages[i][0], to: stages[i + 1][0] };
  Object.assign(edges, {
    k2: { from: "s2", to: "media", label: "keyframes", style: "async", mode: "v" },
    k3: {
      from: "s3",
      to: "media",
      label: "card frames",
      style: "async",
      mode: "v",
      dx: 10,
      dy: 20,
    },
    v3: { from: "s3", to: "vision", label: "read card text", mode: "v" },
    v5: { from: "s5", to: "vision", label: "describe frame", mode: "v" },
    m5: {
      from: "s5",
      to: "media",
      label: "description cache",
      style: "async",
      mode: "v",
      dx: 80,
      dy: 30,
    },
    v6: { from: "s6", to: "vision", label: "critic call", mode: "v" },
    p7: { from: "s7", to: "voice", label: "synthesize", mode: "v" },
    m7: { from: "s7", to: "media", label: "store audio", style: "async", mode: "v", dx: 30 },
    t8: { from: "s8", to: "table", label: "publish cues and timeline", mode: "v" },
    t1: {
      from: "s1",
      to: "table",
      label: "each stage writes",
      style: "async",
      mode: "v",
      dx: -90,
      dy: 25,
    },
  });
  return diagram({
    id: "d02",
    title: "Analysis pipeline: eight stages in the worker",
    width: 1600,
    height: 560,
    desc: "The Booth starts the worker asynchronously. Stages 1 to 8 run in order. Keyframes, card frames, the description cache and cue audio go to the media bucket. Drafting and critic calls go to Bedrock, rendering goes to Polly, and each stage writes to DynamoDB.",
    clusters: [{ x: 250, y: 220, w: 1300, h: 200, title: "Worker Lambda (container)" }],
    nodes,
    edges,
  });
};

// 03. Worker permissions. Source: infra/src/stacks/worker-stack.ts and infra/test/stacks.test.ts.
const d03 = () =>
  diagram({
    id: "d03",
    title: "Worker and Booth permissions (least privilege)",
    width: 1320,
    height: 740,
    desc: "The Booth role may invoke only the worker function. The worker runs as its execution role, which has five grants: S3 get and put on its prefixes, S3 list, DynamoDB get, put and query on the app table, Polly synthesize, and Bedrock invoke on the configured model.",
    clusters: [{ x: 250, y: 230, w: 900, h: 470, title: "Worker execution role (grants)" }],
    nodes: {
      booth: icon(110, 150, "key", "security", "Booth role\n(optional)", "Optional Booth role"),
      fn: icon(560, 150, "lambda", "compute", "Worker function", "Worker Lambda function"),
      role: icon(330, 340, "shield", "security", "Execution role", "Role the function runs as"),
      g1: card(
        800,
        300,
        280,
        52,
        "S3 get and put\nprojects, keyframes, frames, cache, audio",
        CHECK,
      ),
      g2: card(800, 372, 280, 52, "S3 ListBucket\nmedia bucket only", CHECK),
      g3: card(800, 444, 280, 52, "DynamoDB GetItem, PutItem, Query\napp table only", CHECK),
      g4: card(800, 516, 280, 52, "Polly SynthesizeSpeech", CHECK),
      g5: card(800, 588, 280, 52, "Bedrock InvokeModel\nconfigured model only", CHECK),
      bucket: icon(1220, 336, "bucket", "storage", "Media bucket", "Private S3 bucket"),
      table: icon(1220, 444, "table", "database", "App table", "DynamoDB table"),
      voice: icon(1220, 552, "speech", "ai", "Polly", "Amazon Polly"),
      model: icon(1220, 640, "brain", "ai", "Configured model", "Bedrock model"),
    },
    edges: {
      a: {
        from: "booth",
        to: "fn",
        label: "lambda:InvokeFunction, this function only",
        style: "secure",
        mode: "h",
      },
      b: { from: "fn", to: "role", label: "runs as", mode: "h", style: "secure" },
      c1: { from: "role", to: "g1", style: "secure", mode: "h" },
      c2: { from: "role", to: "g2", style: "secure", mode: "h" },
      c3: { from: "role", to: "g3", style: "secure", mode: "h" },
      c4: { from: "role", to: "g4", style: "secure", mode: "h" },
      c5: { from: "role", to: "g5", style: "secure", mode: "h" },
      d1: { from: "g1", to: "bucket", style: "secure", mode: "h" },
      d2: { from: "g2", to: "bucket", style: "secure", mode: "h" },
      d3: { from: "g3", to: "table", style: "secure", mode: "h" },
      d4: { from: "g4", to: "voice", style: "secure", mode: "h" },
      d5: { from: "g5", to: "model", style: "secure", mode: "h" },
    },
  });

// 04. Review lifecycle. Source: core/src/lifecycle.ts TABLE (the only legal transitions).
const d04 = () =>
  diagram({
    id: "d04",
    title: "Cue review lifecycle (human decisions only)",
    width: 1200,
    height: 800,
    desc: "A describer moves a cue between draft, approved, extended and rejected. Extend is allowed only when the pause fits the maximum and the budget. Restore moves a rejected cue back to draft. Flag writes an audit row and leaves the status unchanged.",
    clusters: [{ x: 60, y: 110, w: 760, h: 640, title: "Cue status (core/src/lifecycle.ts)" }],
    nodes: {
      reviewer: icon(950, 170, "user", "client", "Describer\n(human only)", "Describer"),
      draft: card(430, 230, 170, 60, "draft", PROC),
      approved: card(230, 400, 170, 60, "approved", CHECK),
      extended: card(230, 570, 170, 60, "extended\n(video pauses)", CHECK),
      rejected: card(470, 690, 190, 60, "rejected\n(kept for audit)", GATE),
      flag: card(1000, 420, 220, 64, "flag: audit row only\nstatus does not change", PROC),
    },
    edges: {
      r1: { from: "reviewer", to: "draft", label: "edit" },
      r2: { from: "draft", to: "approved", label: "approve", style: "secure" },
      r3: { from: "draft", to: "rejected", label: "reject", style: "deny", dx: 60 },
      r4: {
        from: "approved",
        to: "extended",
        label: "extend (pause fits max and budget)",
        style: "secure",
        dx: -40,
      },
      r5: { from: "approved", to: "draft", label: "edit", style: "async", dx: -90, dy: -20 },
      r6: { from: "approved", to: "rejected", label: "reject", style: "deny", dx: -80 },
      r7: { from: "extended", to: "approved", label: "approve", style: "secure", dx: -70 },
      r8: { from: "extended", to: "draft", label: "edit", style: "async", dx: -20, dy: -10 },
      r9: { from: "extended", to: "rejected", label: "reject", style: "deny" },
      r10: { from: "rejected", to: "draft", label: "restore", style: "secure", dx: 140 },
      r11: { from: "reviewer", to: "flag", label: "any status", style: "async" },
    },
  });

// 05. Scheduler. Source: core/src/scheduler.ts, gaps.ts, pauses.ts and the timing steering.
const d05 = () =>
  diagram({
    id: "d05",
    title: "Scheduler: fit approved cues into gaps, or label a pause",
    width: 1320,
    height: 680,
    desc: "The scheduler takes speech spans, read-aloud blocks, shots, measured cues and configuration. It derives gaps, places cues in shot order with margins, and returns placed cues, unplaced cues with a reason, or extended pauses.",
    clusters: [
      { x: 50, y: 110, w: 380, h: 480, title: "Inputs (integer milliseconds)" },
      { x: 1100, y: 170, w: 190, h: 400, title: "Outputs" },
    ],
    nodes: {
      speech: card(240, 190, 300, 54, "speech spans", PROC),
      aloud: card(240, 270, 300, 54, "read-aloud blocks\n(title cards)", PROC),
      shots: card(240, 350, 300, 54, "shots and anchors", PROC),
      cues: card(240, 430, 300, 54, "approved and extended cues\nmeasured duration", PROC),
      cfg: card(
        240,
        510,
        300,
        60,
        "config\nmargin 250 ms, tolerance 2000 ms\npause max 8000 ms, budget 60000 ms",
        PROC,
      ),
      gaps: card(620, 260, 220, 66, "Gaps\nno speech and no read-aloud", COMP),
      place: card(
        860,
        380,
        230,
        84,
        "Place in shot order\nmargin each side, shift\nwithin tolerance",
        COMP,
      ),
      placed: card(1185, 250, 150, 60, "placed cues\nstart and end", CHECK),
      unplaced: card(1185, 350, 150, 60, "unplaced cues\nreason and options", GATE),
      pauses: card(1185, 450, 150, 60, "pauses\nextended cues only", PROC),
    },
    edges: {
      a: { from: "speech", to: "gaps" },
      b: { from: "aloud", to: "gaps" },
      c: { from: "gaps", to: "place" },
      d: { from: "shots", to: "place" },
      e: { from: "cues", to: "place" },
      f: { from: "cfg", to: "place", style: "async" },
      g: { from: "place", to: "placed", label: "fits", style: "secure", dy: -20 },
      h: { from: "place", to: "unplaced", label: "no gap", style: "deny" },
      i: { from: "place", to: "pauses", label: "extend, pause within max", style: "async", dy: 30 },
    },
  });

// 06. Export flow. Source: apps/booth/lib/export.ts, core/src/export.ts, worker/src/mix.ts.
const d06 = () =>
  diagram({
    id: "d06",
    title: "Export: WebVTT, sidecar and optional audio mix",
    width: 1320,
    height: 640,
    desc: "The export route refuses to run while an approved cue is unplaced. It then selects approved and extended cues, builds the WebVTT file and the sidecar JSON with pauses, and asks the worker for an optional audio mix.",
    clusters: [
      { x: 240, y: 200, w: 400, h: 240, title: "Booth export route" },
      { x: 970, y: 150, w: 300, h: 390, title: "Outputs in media bucket" },
    ],
    nodes: {
      reviewer: icon(100, 320, "user", "client", "Describer", "Describer exports"),
      gate: card(440, 280, 220, 64, "check: no unplaced\napproved cue", GATE),
      select: card(440, 380, 220, 60, "select approved\nand extended cues", PROC),
      build: card(740, 320, 200, 64, "core buildExport\nWebVTT and sidecar", COMP),
      vtt: icon(1120, 240, "doc", "storage", "export.vtt\ndescriptions track", "WebVTT export"),
      side: icon(
        1120,
        370,
        "doc",
        "storage",
        "export.sidecar.json\npauses in ms",
        "Sidecar export",
      ),
      mix: icon(1120, 480, "film", "storage", "export.mix.m4a\noptional", "Audio mix"),
      worker: icon(740, 520, "gear", "compute", "Worker mix event\nffmpeg", "Worker audio mix"),
    },
    edges: {
      a: { from: "reviewer", to: "gate", label: "export" },
      b: { from: "gate", to: "reviewer", label: "blocked", style: "deny", mode: "h", dy: -40 },
      c: { from: "gate", to: "select", label: "passes" },
      d: { from: "select", to: "build" },
      e: { from: "build", to: "vtt" },
      f: { from: "build", to: "side" },
      g: {
        from: "select",
        to: "worker",
        label: "approved cues with audio",
        style: "async",
        mode: "v",
        dx: -60,
      },
      h: { from: "worker", to: "mix", style: "async" },
    },
  });

// 07. Booth request flow. Source: apps/booth/app/api route files.
const d07 = () =>
  diagram({
    id: "d07",
    title: "Booth request flow: from upload to export",
    width: 1320,
    height: 760,
    desc: "A describer creates a project, uploads the clip with a presigned link, starts analysis, reviews cues, sets timing and exports. The Booth routes read and write DynamoDB and the media bucket.",
    clusters: [{ x: 300, y: 110, w: 430, h: 580, title: "Booth API routes (apps/booth/app/api)" }],
    nodes: {
      studio: icon(110, 360, "monitor", "client", "Studio page\nin the browser", "Studio page"),
      up: card(540, 180, 240, 56, "create project and\nupload-url", PROC),
      an: card(540, 268, 240, 56, "analyze, status\nand cancel", PROC),
      cu: card(540, 356, 240, 56, "cue transition, flag,\nshorten and audio", PROC),
      sp: card(540, 444, 240, 56, "speech and schedule", PROC),
      ex: card(540, 532, 240, 56, "export and audit", PROC),
      media: icon(1020, 200, "bucket", "storage", "Media bucket", "Private S3 bucket"),
      worker: icon(1020, 340, "gear", "compute", "Worker Lambda", "Analysis worker"),
      table: icon(1020, 480, "table", "database", "DynamoDB", "Single table"),
    },
    edges: {
      a: { from: "studio", to: "up", label: "1 create project" },
      b: { from: "up", to: "media", label: "2 PUT clip to presigned URL", dy: -24 },
      c: { from: "studio", to: "an", label: "3 start analysis", dy: -24 },
      d: { from: "an", to: "worker", label: "invoke", style: "async" },
      e: { from: "worker", to: "table", label: "stage records", style: "async" },
      f: { from: "studio", to: "cu", label: "4 review", dy: 10 },
      g: { from: "studio", to: "sp", label: "5 timing", dy: 30 },
      h: { from: "studio", to: "ex", label: "6 export", dy: 50 },
      i: { from: "cu", to: "table" },
      j: { from: "sp", to: "table" },
      k: { from: "ex", to: "media", dx: 60 },
    },
  });

// 08. Listen mode. Source: apps/booth/lib/listen.ts, studio-model.ts, cues/[cueId]/audio route.
const d08 = () =>
  diagram({
    id: "d08",
    title: "Listen mode: description audio at each cue window",
    width: 1320,
    height: 560,
    desc: "A listener opens listen mode. The page loads one short-lived audio link per approved or extended cue from the audio route, which checks the owner, the cue and the measured hash. The player plays the audio and announces the cue as text. Missing audio is skipped and announced.",
    clusters: [{ x: 240, y: 120, w: 440, h: 330, title: "Studio (browser)" }],
    nodes: {
      listener: icon(100, 280, "user", "client", "Listener\nkeyboard or screen reader", "Listener"),
      page: icon(360, 230, "monitor", "client", "Studio page\nmode=listen", "Listen mode page"),
      links: card(370, 340, 230, 60, "fetch audio link per\napproved and extended cue", PROC),
      player: card(590, 340, 150, 60, "player\nvideo with cue windows", PROC),
      route: icon(
        820,
        230,
        "shield",
        "security",
        "Audio route\nchecks owner, cue, hash",
        "Audio link route",
      ),
      s3: icon(1100, 230, "bucket", "storage", "Media bucket\naudio objects", "Private S3 bucket"),
    },
    edges: {
      a: { from: "listener", to: "page", label: "opens" },
      b: { from: "page", to: "links", label: "load", mode: "v" },
      c: { from: "links", to: "route", label: "GET audio URL", dy: -24 },
      d: { from: "route", to: "s3", label: "presigned download, 5 minutes", style: "secure" },
      e: { from: "s3", to: "player", label: "audio", style: "async", mode: "v", dx: 120 },
      f: {
        from: "links",
        to: "player",
        label: "missing audio: skipped and announced",
        style: "deny",
        mode: "h",
      },
      g: { from: "player", to: "listener", label: "current cue as text", style: "async", dy: 80 },
    },
  });

// 09. Infrastructure stacks. Source: infra/src/app.ts, infra/src/stacks, infra/README.md.
const d09 = () =>
  diagram({
    id: "d09",
    title: "CDK stacks and what each one creates",
    width: 1320,
    height: 780,
    desc: "Five stacks: storage with the private bucket and optional CORS, data with the table, worker with the container Lambda and its role, deploy with the GitHub OIDC trust and a role that updates only the worker code, and budgets with two monthly alerts.",
    clusters: [
      { x: 40, y: 110, w: 250, h: 170, title: "GhostNarratorBudgets" },
      { x: 330, y: 110, w: 560, h: 170, title: "GhostNarratorStorage" },
      { x: 930, y: 110, w: 330, h: 170, title: "GhostNarratorData" },
      { x: 330, y: 330, w: 560, h: 180, title: "GhostNarratorWorker" },
      { x: 40, y: 330, w: 250, h: 360, title: "GhostNarratorDeploy" },
    ],
    nodes: {
      budget: icon(
        165,
        220,
        "coin",
        "management",
        "Budgets 25 and 50 USD",
        "Monthly budget alerts",
      ),
      bucket: icon(
        470,
        220,
        "bucket",
        "storage",
        "Media bucket\nprivate, SSL, 30 days",
        "Media bucket",
      ),
      cors: card(700, 220, 170, 64, "CORS rule\nonly if BOOTH_ORIGINS", GATE),
      table: icon(1095, 220, "table", "database", "Table\non demand, PITR", "DynamoDB table"),
      fn: icon(660, 420, "lambda", "compute", "Container Lambda\n2048 MB, 900 s", "Worker Lambda"),
      role: icon(
        450,
        420,
        "shield",
        "security",
        "Execution role\nleast privilege",
        "Worker execution role",
      ),
      oidc: icon(165, 430, "key", "security", "GitHub OIDC\nprovider", "OIDC provider"),
      deployrole: card(
        165,
        580,
        200,
        80,
        "Deploy role\nUpdateFunctionCode only\nmain branch only",
        SEC,
      ),
    },
    edges: {
      a: { from: "fn", to: "table", label: "reads and writes", mode: "h" },
      b: { from: "fn", to: "bucket", label: "reads and writes", mode: "v", dx: 30 },
      c: { from: "role", to: "fn", label: "runs as", style: "async", mode: "h" },
      d: { from: "oidc", to: "deployrole", label: "trust", style: "secure", mode: "v" },
      e: {
        from: "deployrole",
        to: "fn",
        label: "update code only",
        style: "secure",
        mode: "h",
        dy: 40,
      },
      f: { from: "cors", to: "bucket", style: "async", mode: "h" },
    },
  });

// 10. CI pipeline. Source: .github/workflows/ci.yml (verify job steps, in file order).
const d10 = () =>
  diagram({
    id: "d10",
    title: "CI pipeline on every push and pull request",
    width: 1120,
    height: 400,
    desc: "The verify job on GitHub Actions runs two ordered groups. The first runs the file checks: style, the kiro guard, spec integrity, links, contrast, tokens and the high severity audit. The second runs format, lint, typecheck, the projectionist build, the tests and the booth build.",
    clusters: [{ x: 280, y: 110, w: 800, h: 240, title: "verify job (Node 22)" }],
    nodes: {
      push: icon(120, 210, "github", "github", "Push or pull\nrequest", "GitHub event"),
      g: card(
        540,
        210,
        340,
        120,
        "1 file checks\nstyle, kiro, spec, links, contrast,\ntokens, high severity audit",
        CHECK,
      ),
      c: card(
        920,
        210,
        320,
        120,
        "2 code checks\nformat, lint, typecheck, build,\ntest, build booth",
        CHECK,
      ),
    },
    edges: {
      a: { from: "push", to: "g", label: "runs on push" },
      b: { from: "g", to: "c", label: "then" },
    },
  });

// 11. Projectionist MCP. Source: mcp/projectionist/src/index.ts, sandbox.ts, tools, worker ffmpeg.
const d11 = () =>
  diagram({
    id: "d11",
    title: "Projectionist MCP server: four tools behind a path sandbox",
    width: 1320,
    height: 640,
    desc: "A client calls four tools over stdio. Each input path passes the sandbox first. ffmpeg runs with fixed argument arrays. OCR runs only when configured, and its text is treated as untrusted data.",
    clusters: [{ x: 250, y: 120, w: 380, h: 360, title: "Projectionist server (stdio)" }],
    nodes: {
      agent: icon(110, 300, "monitor", "client", "Kiro or MCP client\nstdio", "MCP client"),
      tools: card(
        440,
        230,
        260,
        110,
        "Four tools\ndetect_shots, detect_speech,\nextract_frames, read_title_cards",
        PROC,
      ),
      sandbox: card(440, 390, 260, 70, "path sandbox\nWORKDIR only, symlinks", GATE),
      runner: icon(
        860,
        240,
        "gear",
        "compute",
        "ffmpeg runner\nfixed args, 120 s",
        "ffmpeg runner",
      ),
      ocr: icon(1080, 390, "brain", "ai", "Bedrock OCR\nonly when configured", "Optional OCR"),
      disk: icon(
        860,
        420,
        "film",
        "storage",
        "WORKDIR files\nframes and clips",
        "Working directory",
      ),
    },
    edges: {
      a: { from: "agent", to: "tools", label: "tool call, 60 s limit" },
      b: { from: "tools", to: "sandbox", label: "path check", style: "secure", mode: "v" },
      c: { from: "sandbox", to: "disk", label: "inside only", style: "secure" },
      d: { from: "tools", to: "runner", label: "run" },
      e: { from: "runner", to: "disk", label: "reads", style: "async", mode: "v" },
      f: { from: "tools", to: "ocr", label: "card text is untrusted", style: "async", dy: 60 },
    },
  });

// 12. Usher CLI. Source: apps/usher/src/cli.ts, collectFiles, lint rules, report.
const d12 = () =>
  diagram({
    id: "d12",
    title: "Usher: find videos without an audio description track",
    width: 1200,
    height: 420,
    desc: "usher lint collects html, jsx and tsx files, skipping node_modules, git, dist and symbolic links. It checks each video for a description track or a documented alternative, then reports as text or JSON with exit codes 0, 1 or 2.",
    clusters: [{ x: 260, y: 110, w: 900, h: 220, title: "usher lint" }],
    nodes: {
      author: icon(110, 220, "user", "client", "Author or CI", "Author or CI"),
      walk: card(400, 220, 160, 90, "collect files\n.html .jsx .tsx", PROC),
      video: card(590, 220, 160, 90, "video elements\nin the markup", PROC),
      rules: card(780, 220, 170, 90, "rules\ndescription track", CHECK),
      report: card(980, 220, 170, 90, "report\ntext or JSON\nexit 0, 1 or 2", PROC),
    },
    edges: {
      a: { from: "author", to: "walk", label: "usher lint <paths>" },
      b: { from: "walk", to: "video" },
      c: { from: "video", to: "rules" },
      d: { from: "rules", to: "report", label: "findings" },
      e: {
        from: "report",
        to: "author",
        label: "markup-only note",
        style: "async",
        mode: "h",
        dy: 80,
      },
    },
  });

// 13. Trust boundaries. Source: .kiro/steering/security.md, worker/src/lambda.ts parse functions.
const d13 = () =>
  diagram({
    id: "d13",
    title: "Trust boundaries: what is checked before it is used",
    width: 1240,
    height: 620,
    desc: "Uploads, OCR text and model output, and browser requests are untrusted. Each passes a boundary check: probing by content, a strict schema, or id and object key checks. Only checked data reaches the scheduler and exports.",
    clusters: [
      { x: 50, y: 110, w: 330, h: 420, title: "Untrusted input" },
      { x: 480, y: 110, w: 330, h: 420, title: "Boundary checks" },
    ],
    nodes: {
      upload: card(215, 200, 280, 66, "uploaded video\nfile name and metadata", GATE),
      text: card(215, 320, 280, 66, "title card text (OCR)\nmodel output", GATE),
      browser: card(215, 440, 280, 66, "browser requests\nids, cue text, voice", GATE),
      probe: card(640, 200, 230, 66, "probe by content\nsize and duration limits", CHECK),
      schema: card(640, 320, 230, 66, "strict schema parse\nno free text repair", CHECK),
      ids: card(640, 440, 230, 66, "id patterns and\nobject key checks", CHECK),
      trusted: icon(
        1040,
        320,
        "shield",
        "security",
        "Core scheduler, WebVTT\nand exports",
        "Trusted core",
      ),
    },
    edges: {
      a: { from: "upload", to: "probe" },
      b: { from: "text", to: "schema" },
      c: { from: "browser", to: "ids" },
      d: { from: "probe", to: "trusted", style: "secure", dy: -30 },
      e: { from: "schema", to: "trusted", style: "secure" },
      f: {
        from: "ids",
        to: "trusted",
        label: "refused before any AWS call",
        style: "deny",
        dy: 40,
      },
    },
  });

// 14. Data layout. Source: apps/booth/lib/repository/dynamo.ts header, worker/src/repository.ts, projects.ts.
const d14 = () =>
  diagram({
    id: "d14",
    title: "Data layout: one DynamoDB table and one private bucket",
    width: 1320,
    height: 700,
    desc: "One DynamoDB table with partition and sort keys: projects, cues, decisions, runs, stage records and sessions. One private bucket with prefixes for the source video and exports, keyframes and frames, the description cache and cue audio, and large run artifacts.",
    clusters: [
      { x: 50, y: 110, w: 660, h: 520, title: "DynamoDB table (pk, sk)" },
      { x: 760, y: 110, w: 520, h: 520, title: "Media bucket (prefixes)" },
    ],
    nodes: {
      p: card(380, 200, 540, 56, "PROJECTS / <projectId>\nproject", DB),
      c: card(380, 280, 540, 56, "PROJECT#<id> / CUE#<cueId>\ncue", DB),
      d: card(380, 360, 540, 56, "PROJECT#<id> / DEC#<id>\ndecision, written once", DB),
      r: card(380, 440, 540, 56, "PROJECT#<id> / RUN\nanalysis run", DB),
      st: card(380, 520, 540, 56, "PROJECT#<id> / STAGE#<name>\nstage record from the worker", DB),
      se: card(380, 600, 540, 50, "SESSION#<hash> / META\nsession", DB),
      src: card(1040, 200, 400, 56, "projects/<id>/source and exports", STO),
      kf: card(1040, 280, 400, 56, "keyframes/<id>/ and frames/<id>/", STO),
      cache: card(1040, 360, 400, 56, "cache/<id>/ and audio/<id>/", STO),
      art: card(1040, 440, 400, 56, "artifacts/<id>.json\nlarge run output", STO),
    },
    edges: {
      e1: { from: "c", to: "cache", style: "async", mode: "h", dy: -20 },
      e2: { from: "r", to: "art", style: "async", mode: "h" },
    },
  });

const BUILDS = [
  ["01-system-overview", d01],
  ["02-analysis-pipeline", d02],
  ["03-worker-permissions", d03],
  ["04-review-lifecycle", d04],
  ["05-scheduler", d05],
  ["06-export-flow", d06],
  ["07-booth-routes", d07],
  ["08-listen-mode", d08],
  ["09-infra-stacks", d09],
  ["10-ci-pipeline", d10],
  ["11-projectionist-mcp", d11],
  ["12-usher-cli", d12],
  ["13-trust-boundaries", d13],
  ["14-data-layout", d14],
];

mkdirSync(OUT, { recursive: true });
for (const [name, build] of BUILDS) {
  const svg = build();
  if (/[\u2013\u2014]/.test(svg))
    throw new Error(`${name}: a dash character is not allowed in labels`);
  writeFileSync(join(OUT, `${name}.svg`), svg, "utf8");
  console.log(`wrote ${name}.svg`);
}

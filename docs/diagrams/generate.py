#!/usr/bin/env python3
"""Architecture diagrams for Ghost Narrator, written as Graphviz DOT source (diagram as code).

Each diagram is a DOT string below. The script runs the `dot` binary and writes a PNG (for README
previews) and an SVG (sharp, selectable text) to docs/diagrams/img. The SVG has no external files, so it
renders the same on any machine.

Run from the repository root:

    python docs/diagrams/generate.py      # needs the Graphviz `dot` binary (dot -V must print a version)

Label rule: no em dash and no en dash in any label. Ranges use "to". Every claim in a diagram names its
source in the comment above it.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "diagrams" / "img"

if os.name == "nt" and not shutil.which("dot"):
    for candidate in (r"C:\Program Files\Graphviz\bin", r"C:\Program Files (x86)\Graphviz\bin"):
        if os.path.isfile(os.path.join(candidate, "dot.exe")):
            os.environ["PATH"] = candidate + os.pathsep + os.environ.get("PATH", "")
            break

# Edge colors, one meaning each, used the same way in every diagram.
SOLID = "#333333"   # synchronous request or data path
ASYNC = "#888888"   # background, optional or dashed flow
DENY = "#cc0000"    # refusal, error or blocked path
SECURE = "#0f766e"  # permission, trust or allowed transition

# Node fills by kind. Service boxes use the same family of colors as the AWS architecture icons.
PERSON = ("#eef2f7", "#475569")
CLIENT = ("#eef2f7", "#475569")
PROCESS = ("#ffffff", "#475569")
COMPUTE = ("#fde7c7", "#ed7100")
STORAGE = ("#e2f2e0", "#3f8624")
DATABASE = ("#e0e8ff", "#3b48cc")
AI = ("#dcf5f0", "#01a88d")
VOICE = ("#dff2ee", "#0f766e")
TOOL = ("#fff4d6", "#b45309")
CHECK = ("#eaf7ef", "#15803d")
GATE = ("#fdecec", "#b91c1c")

HEADER = """digraph G {
  graph [rankdir=%s, bgcolor="white", pad=0.4, nodesep=0.45, ranksep=0.9, fontname="Arial",
         fontsize=20, labelloc=t, label=<<B>%s</B>>, splines=true, newrank=true];
  node [shape=box, style="rounded,filled", fontname="Arial", fontsize=13, margin="0.22,0.12",
        penwidth=1.4, color="#475569", fillcolor="white"];
  edge [fontname="Arial", fontsize=11, penwidth=1.3, arrowsize=0.8, color="%s"];
"""


def node(name: str, label: str, kind: tuple[str, str], shape: str = "box") -> str:
    fill, border = kind
    text = label.replace('"', '\\"')
    return f'  {name} [label="{text}", fillcolor="{fill}", color="{border}", shape={shape}];\n'


def edge(a: str, b: str, label: str = "", color: str = SOLID, style: str = "solid") -> str:
    attrs = [f'color="{color}"', f'style={style}']
    if label:
        attrs.append(f'label="{label.replace(chr(34), chr(92) + chr(34))}"')
    return f"  {a} -> {b} [{', '.join(attrs)}];\n"


def cluster(name: str, title: str, body: str) -> str:
    return (
        f'  subgraph cluster_{name} {{\n    label="{title}"; fontname="Arial Bold"; fontsize=14;\n'
        f'    style="rounded,dashed"; color="#9ca3af"; bgcolor="#f5f9fd";\n{body}  }}\n'
    )


def wrap(rankdir: str, title: str, body: str, edge_color: str = SOLID) -> str:
    return HEADER % (rankdir, title, edge_color) + body + "}\n"


# 01. System overview. Source: docs/ARCHITECTURE.md, apps/booth/lib, worker/src/lambda.ts.
def d01() -> str:
    body = (
        node("describer", "Describer", PERSON, "ellipse")
        + node("developer", "Developer or agent", PERSON, "ellipse")
        + cluster("vercel", "Vercel", node("booth", "Booth studio\\nNext.js and API routes", CLIENT))
        + cluster(
            "aws",
            "AWS account",
            node("media", "Media bucket\\nprivate, presigned links", STORAGE)
            + node("table", "App table\\nprojects, cues,\\ndecisions, runs", DATABASE)
            + node("worker", "Worker Lambda\\ncontainer with ffmpeg", COMPUTE)
            + node("vision", "Bedrock\\nvision draft and critic", AI)
            + node("voice", "Polly\\nNeural voices", VOICE),
        )
        + cluster(
            "local",
            "Local tools",
            node("usher", "Usher CLI\\nvideo lint", TOOL)
            + node("mcp", "Projectionist MCP\\nlocal frame tools", TOOL),
        )
        + edge("describer", "booth", "reviews cues")
        + edge("booth", "media", "presigned upload and download")
        + edge("booth", "table", "reads and writes")
        + edge("booth", "worker", "starts stages", ASYNC, "dashed")
        + edge("worker", "media", "frames, audio, exports")
        + edge("worker", "table", "stage records")
        + edge("worker", "vision", "drafts, critic, OCR")
        + edge("worker", "voice", "cue audio")
        + edge("developer", "usher", "lints markup")
        + edge("developer", "mcp", "calls tools", ASYNC, "dashed")
        + edge("mcp", "worker", "frames and OCR", ASYNC, "dashed")
    )
    return wrap("LR", "Ghost Narrator system overview", body)


# 02. Analysis pipeline. Source: worker/src/handler.ts stage order (design 2.3), worker/src/lambda.ts.
def d02() -> str:
    stages = [
        ("s1", "1 probe\\nffprobe metadata"),
        ("s2", "2 shots\\nffmpeg scene cuts"),
        ("s3", "3 title cards\\nblack spans, luma, OCR"),
        ("s4", "4 speech map\\nsilencedetect"),
        ("s5", "5 drafts\\nkeyframe per shot"),
        ("s6", "6 critic\\nlength and speculation"),
        ("s7", "7 measure\\nrender and measure audio"),
        ("s8", "8 schedule\\ncore scheduler"),
    ]
    body = node("booth", "Booth\\nanalyze route", CLIENT)
    body += cluster("worker", "Worker Lambda (container)", "".join(node(n, t, COMPUTE) for n, t in stages))
    body += node("media", "Media bucket\\nframes, cache, audio", STORAGE)
    body += node("vision", "Bedrock\\nConverse", AI)
    body += node("voice", "Polly", VOICE)
    body += node("table", "DynamoDB\\nstage records and cues", DATABASE)
    body += edge("booth", "s1", "async invoke")
    chain = [n for n, _ in stages]
    for a, b in zip(chain, chain[1:]):
        body += edge(a, b)
    body += edge("s2", "media", "keyframes", ASYNC, "dashed")
    body += edge("s3", "media", "card frames", ASYNC, "dashed")
    body += edge("s3", "vision", "read card text")
    body += edge("s5", "vision", "describe frame")
    body += edge("s5", "media", "description cache", ASYNC, "dashed")
    body += edge("s6", "vision", "critic call")
    body += edge("s7", "voice", "synthesize")
    body += edge("s7", "media", "store audio", ASYNC, "dashed")
    body += edge("s8", "table", "publish cues and timeline")
    body += edge("s1", "table", "each stage writes", ASYNC, "dotted")
    return wrap("LR", "Analysis pipeline: eight stages in the worker", body)


# 03. Worker permissions. Source: infra/src/stacks/worker-stack.ts and infra/test/stacks.test.ts.
def d03() -> str:
    body = (
        node("booth", "Booth role\\n(optional, BOOTH_ROLE_NAME)", CLIENT)
        + node("fn", "Worker Lambda function", COMPUTE)
        + cluster(
            "role",
            "Worker execution role (grants)",
            node("wrole", "Execution role\\nthe function runs as this role", CHECK)
            + node("g1", "S3 get and put\\nprojects, keyframes, frames,\\ncache, audio, artifacts", CHECK)
            + node("g2", "S3 ListBucket\\nmedia bucket only", CHECK)
            + node("g3", "DynamoDB GetItem, PutItem, Query\\napp table only", CHECK)
            + node("g4", "Polly SynthesizeSpeech", CHECK)
            + node("g5", "Bedrock InvokeModel\\nconfigured model only", CHECK),
        )
        + node("bucket", "Media bucket", STORAGE)
        + node("table", "App table", DATABASE)
        + node("model", "Configured model", AI)
        + node("voice", "Polly", VOICE)
        + edge("booth", "fn", "lambda:InvokeFunction, this function only", SECURE)
        + edge("fn", "wrole", "runs as", SECURE)
        + edge("wrole", "g1", "", SECURE)
        + edge("wrole", "g2", "", SECURE)
        + edge("wrole", "g3", "", SECURE)
        + edge("wrole", "g4", "", SECURE)
        + edge("wrole", "g5", "", SECURE)
        + edge("g1", "bucket", "", SECURE)
        + edge("g2", "bucket", "", SECURE)
        + edge("g3", "table", "", SECURE)
        + edge("g4", "voice", "", SECURE)
        + edge("g5", "model", "", SECURE)
    )
    return wrap("LR", "Worker and Booth permissions (least privilege)", body)


# 04. Review lifecycle. Source: core/src/lifecycle.ts TABLE (the only legal transitions).
def d04() -> str:
    body = (
        node("reviewer", "Describer\\n(human only)", PERSON, "ellipse")
        + cluster(
            "status",
            "Cue status (core/src/lifecycle.ts)",
            node("draft", "draft", PROCESS)
            + node("approved", "approved", CHECK)
            + node("extended", "extended\\n(video pauses)", CHECK)
            + node("rejected", "rejected\\n(kept for audit)", GATE),
        )
        + node("flag", "flag: audit row only\\nstatus does not change", PROCESS)
        + edge("reviewer", "draft", "edit")
        + edge("draft", "approved", "approve", SECURE)
        + edge("draft", "rejected", "reject", DENY)
        + edge("approved", "extended", "extend (pause fits max and budget)", SECURE)
        + edge("approved", "draft", "edit", ASYNC, "dashed")
        + edge("approved", "rejected", "reject", DENY)
        + edge("extended", "approved", "approve", SECURE)
        + edge("extended", "draft", "edit", ASYNC, "dashed")
        + edge("extended", "rejected", "reject", DENY)
        + edge("rejected", "draft", "restore", SECURE)
        + edge("reviewer", "flag", "any status", ASYNC, "dotted")
    )
    return wrap("TB", "Cue review lifecycle (human decisions only)", body)


# 05. Scheduler. Source: core/src/scheduler.ts, gaps.ts, pauses.ts; config values from timing steering.
def d05() -> str:
    body = (
        cluster(
            "inputs",
            "Inputs (integer milliseconds)",
            node("speech", "speech spans", PROCESS)
            + node("aloud", "read-aloud blocks\\n(title cards)", PROCESS)
            + node("shots", "shots and anchors", PROCESS)
            + node("cues", "approved and extended cues\\nmeasured duration", PROCESS)
            + node("cfg", "config\\nmargin 250 ms, tolerance 2000 ms\\npause max 8000 ms, budget 60000 ms", PROCESS),
        )
        + node("gaps", "Gaps\\nno speech and no read-aloud", COMPUTE)
        + node("place", "Place in shot order\\nmargin each side,\\nshift within tolerance", COMPUTE)
        + cluster(
            "outputs",
            "Outputs",
            node("placed", "placed cues\\nstart and end", CHECK)
            + node("unplaced", "unplaced cues\\nreason and options", GATE)
            + node("pauses", "pauses\\nextended cues only", TOOL),
        )
        + edge("speech", "gaps")
        + edge("aloud", "gaps")
        + edge("gaps", "place")
        + edge("shots", "place")
        + edge("cues", "place")
        + edge("cfg", "place", "", ASYNC, "dashed")
        + edge("place", "placed", "fits", SECURE)
        + edge("place", "unplaced", "no gap", DENY)
        + edge("place", "pauses", "extend, pause within max", ASYNC, "dashed")
    )
    return wrap("LR", "Scheduler: fit approved cues into gaps, or label a pause", body)


# 06. Export flow. Source: apps/booth/lib/export.ts, core/src/export.ts, worker/src/mix.ts.
def d06() -> str:
    body = (
        node("reviewer", "Describer", PERSON, "ellipse")
        + cluster(
            "booth",
            "Booth export route",
            node("gate", "check: no unplaced\\napproved cue", GATE, "diamond")
            + node("select", "select approved\\nand extended cues", PROCESS),
        )
        + node("build", "core buildExport\\nWebVTT and sidecar", COMPUTE)
        + cluster(
            "out",
            "Outputs in media bucket",
            node("vtt", "export.vtt\\ndescriptions track", STORAGE)
            + node("side", "export.sidecar.json\\npauses in milliseconds", STORAGE)
            + node("mix", "export.mix.m4a\\noptional audio mix", STORAGE),
        )
        + node("worker", "Worker mix event\\nffmpeg", COMPUTE)
        + edge("reviewer", "gate", "export")
        + edge("gate", "reviewer", "blocked", DENY)
        + edge("gate", "select", "passes")
        + edge("select", "build")
        + edge("build", "vtt")
        + edge("build", "side")
        + edge("select", "worker", "approved cues with audio", ASYNC, "dashed")
        + edge("worker", "mix", "", ASYNC)
    )
    return wrap("LR", "Export: WebVTT, sidecar and optional audio mix", body)


# 07. Booth request flow. Source: apps/booth/app/api route files.
def d07() -> str:
    body = (
        node("studio", "Studio page\\nbrowser", CLIENT)
        + cluster(
            "routes",
            "Booth API routes (apps/booth/app/api)",
            node("up", "create project and\\nupload-url", PROCESS)
            + node("an", "analyze, status and cancel", PROCESS)
            + node("cu", "cue transition, flag,\\nshorten and audio", PROCESS)
            + node("sp", "speech and schedule", PROCESS)
            + node("ex", "export and audit", PROCESS),
        )
        + node("s3", "Media bucket", STORAGE)
        + node("worker", "Worker Lambda", COMPUTE)
        + node("table", "DynamoDB", DATABASE)
        + edge("studio", "up", "1 create project")
        + edge("up", "s3", "2 PUT clip to presigned URL")
        + edge("studio", "an", "3 start analysis")
        + edge("an", "worker", "invoke", ASYNC, "dashed")
        + edge("worker", "table", "stage records", ASYNC, "dotted")
        + edge("studio", "cu", "4 review")
        + edge("studio", "sp", "5 timing")
        + edge("studio", "ex", "6 export")
        + edge("cu", "table")
        + edge("sp", "table")
        + edge("ex", "s3")
    )
    return wrap("LR", "Booth request flow: from upload to export", body)


# 08. Listen mode. Source: apps/booth/lib/listen.ts, studio-model.ts, cues/[cueId]/audio route.
def d08() -> str:
    body = (
        node("listener", "Listener\\nkeyboard or screen reader", PERSON, "ellipse")
        + cluster(
            "browser",
            "Studio (browser)",
            node("page", "Studio page\\nmode=listen", CLIENT)
            + node("links", "fetch audio link per\\napproved and extended cue", PROCESS)
            + node("player", "player\\nvideo with cue windows", PROCESS),
        )
        + node("route", "audio route\\nchecks owner, cue, measured hash", COMPUTE)
        + node("s3", "Media bucket\\naudio/<project>/<cue>/<hash>.mp3", STORAGE)
        + edge("listener", "page", "opens")
        + edge("page", "links", "load")
        + edge("links", "route", "GET audio URL")
        + edge("route", "s3", "presigned download, 5 minutes", SECURE)
        + edge("s3", "player", "audio", ASYNC, "dashed")
        + edge("links", "player", "missing audio: skipped and announced", DENY)
        + edge("player", "listener", "current cue as text", ASYNC, "dotted")
    )
    return wrap("LR", "Listen mode: the player plays description audio at each cue window", body)


# 09. Infrastructure stacks. Source: infra/src/app.ts, infra/src/stacks, infra/README.md.
def d09() -> str:
    body = (
        cluster(
            "storage",
            "GhostNarratorStorage",
            node("bucket", "Media bucket\\nprivate, SSL only\\nlifecycle 30 days", STORAGE)
            + node("cors", "CORS rule\\nonly when BOOTH_ORIGINS is set", TOOL),
        )
        + cluster("data", "GhostNarratorData", node("table", "Table\\non demand, PITR\\ngenerated name", DATABASE))
        + cluster(
            "worker",
            "GhostNarratorWorker",
            node("fn", "Container Lambda\\n2048 MB, 900 s\\ngenerated name", COMPUTE)
            + node("role", "Execution role\\nleast privilege", CHECK),
        )
        + cluster(
            "deploy",
            "GhostNarratorDeploy",
            node("oidc", "GitHub OIDC provider", PROCESS)
            + node("deployrole", "Deploy role\\nUpdateFunctionCode only\\nmain branch only", GATE),
        )
        + cluster("budgets", "GhostNarratorBudgets", node("budget", "Budgets 25 and 50 USD\\nalerts to e-mail", TOOL))
        + edge("fn", "table", "reads and writes")
        + edge("fn", "bucket", "reads and writes")
        + edge("role", "fn", "runs as", ASYNC, "dashed")
        + edge("oidc", "deployrole", "trust", SECURE)
        + edge("deployrole", "fn", "update code only", SECURE)
        + edge("cors", "bucket", "", ASYNC, "dotted")
    )
    return wrap("LR", "CDK stacks and what each one creates", body)


# 10. CI pipeline. Source: .github/workflows/ci.yml (verify job steps, in file order).
def d10() -> str:
    body = (
        node("push", "Push or pull request", PERSON, "ellipse")
        + cluster(
            "verify",
            "verify job (Node 22)",
            node("g", "1 checks\\nstyle, kiro, spec, links,\\nUI contrast, tokens,\\naudit high and critical", CHECK)
            + node("c", "2 code\\nformat, lint, typecheck,\\nbuild projectionist,\\ntest, build booth", CHECK),
        )
        + edge("push", "g", "runs on push")
        + edge("g", "c", "then")
    )
    return wrap("LR", "CI pipeline on every push and pull request", body)


# 11. Projectionist MCP. Source: mcp/projectionist/src/index.ts, sandbox.ts, tools, worker/src/ffmpeg.
def d11() -> str:
    body = (
        node("agent", "Kiro or MCP client\\nstdio", CLIENT)
        + cluster(
            "server",
            "Projectionist server (stdio)",
            node("tools", "detect_shots\\ndetect_speech\\nextract_frames\\nread_title_cards", TOOL)
            + node("sandbox", "path sandbox\\nWORKDIR only, symlinks\\nresolved before use", GATE),
        )
        + node("runner", "ffmpeg runner\\nfixed argument arrays\\n120 s timeout, one retry", COMPUTE)
        + node("ocr", "Bedrock OCR\\nonly when BEDROCK_MODEL_ID\\nand credentials are set", AI)
        + node("disk", "WORKDIR files\\nframes and clips", STORAGE)
        + edge("agent", "tools", "tool call, 60 s limit")
        + edge("tools", "sandbox", "path check", SECURE)
        + edge("sandbox", "disk", "inside only", SECURE)
        + edge("tools", "runner", "run")
        + edge("runner", "disk", "reads", ASYNC, "dashed")
        + edge("tools", "ocr", "card text is untrusted", ASYNC, "dashed")
    )
    return wrap("LR", "Projectionist MCP server: four tools behind a path sandbox", body)


# 12. Usher CLI. Source: apps/usher/src/cli.ts, collectFiles, lint rules, report.
def d12() -> str:
    body = (
        node("author", "Author or CI", PERSON, "ellipse")
        + cluster(
            "lint",
            "usher lint",
            node("walk", "collect files\\n.html .jsx .tsx\\nskip node_modules, .git,\\ndist and symlinks", PROCESS)
            + node("rules", "rules\\nvideo-description-track\\nalt value check", CHECK)
            + node("report", "report\\ntext or --json\\nexit 0, 1 or 2", PROCESS),
        )
        + node("video", "video elements in markup", TOOL)
        + edge("author", "walk", "usher lint <paths>")
        + edge("walk", "video")
        + edge("video", "rules")
        + edge("rules", "report", "findings")
        + edge("report", "author", "prints markup-only note", ASYNC, "dotted")
    )
    return wrap("LR", "Usher: find videos without an audio description track", body)


# 13. Trust boundaries. Source: .kiro/steering/security.md; parse functions in worker/src/lambda.ts.
def d13() -> str:
    body = (
        cluster(
            "untrusted",
            "Untrusted input",
            node("upload", "uploaded video\\nfile name and metadata", GATE)
            + node("text", "title card text (OCR)\\nmodel output", GATE)
            + node("browser", "browser requests\\nids, cue text, voice", GATE),
        )
        + cluster(
            "checks",
            "Boundary checks",
            node("probe", "probe by content, not extension\\nsize and duration limits", CHECK)
            + node("schema", "strict schema parse\\nno free text repair", CHECK)
            + node("ids", "id patterns and\\nobject key checks", CHECK),
        )
        + node("trusted", "core scheduler, WebVTT\\nand exports", COMPUTE)
        + edge("upload", "probe")
        + edge("text", "schema")
        + edge("browser", "ids")
        + edge("probe", "trusted", "passes", SECURE)
        + edge("schema", "trusted", "passes", SECURE)
        + edge("ids", "trusted", "refused before any AWS call", DENY)
    )
    return wrap("LR", "Trust boundaries: what is checked before it is used", body)


# 14. Data layout. Source: apps/booth/lib/repository/dynamo.ts header, worker/src/repository.ts, projects.ts.
def d14() -> str:
    body = (
        cluster(
            "table",
            "DynamoDB table (pk, sk)",
            node("p", "PROJECTS / <projectId>\\nproject", DATABASE)
            + node("c", "PROJECT#<id> / CUE#<cueId>\\ncue", DATABASE)
            + node("d", "PROJECT#<id> / DEC#<id>\\ndecision, never replaced", DATABASE)
            + node("r", "PROJECT#<id> / RUN\\nanalysis run", DATABASE)
            + node("st", "PROJECT#<id> / STAGE#<name>\\nwritten by the worker", DATABASE)
            + node("se", "SESSION#<hash> / META\\nsession", DATABASE),
        )
        + cluster(
            "bucket",
            "Media bucket (prefixes)",
            node("src", "projects/<id>/source\\nprojects/<id>/exports/", STORAGE)
            + node("kf", "keyframes/<id>/<shot>.jpg\\nframes/<id>/<card>.jpg", STORAGE)
            + node("cache", "cache/<id>/descriptions/\\naudio/<id>/<cue>/<hash>.mp3", STORAGE)
            + node("art", "artifacts/<id>.json\\nlarge run output", STORAGE),
        )
        + edge("c", "cache", "", ASYNC, "dotted")
        + edge("r", "art", "", ASYNC, "dotted")
    )
    return wrap("LR", "Data layout: one DynamoDB table and one private bucket", body)


DIAGRAMS = [d01, d02, d03, d04, d05, d06, d07, d08, d09, d10, d11, d12, d13, d14]
NAMES = [
    "01-system-overview",
    "02-analysis-pipeline",
    "03-worker-permissions",
    "04-review-lifecycle",
    "05-scheduler",
    "06-export-flow",
    "07-booth-routes",
    "08-listen-mode",
    "09-infra-stacks",
    "10-ci-pipeline",
    "11-projectionist-mcp",
    "12-usher-cli",
    "13-trust-boundaries",
    "14-data-layout",
]
_FORBIDDEN = ("\u2014", "\u2013")


def render(name: str, source: str) -> None:
    if any(ch in source for ch in _FORBIDDEN):
        raise SystemExit(f"{name}: a dash character in a label is not allowed")
    dot_file = OUT / f"{name}.dot"
    dot_file.write_text(source, encoding="utf-8")
    for fmt, target in (("png", OUT / f"{name}.png"), ("svg", OUT / f"{name}.svg")):
        extra = ["-Gdpi=150"] if fmt == "png" else []
        subprocess.run(["dot", f"-T{fmt}", *extra, "-o", str(target), str(dot_file)], check=True)


def main() -> int:
    if shutil.which("dot") is None:
        print("The Graphviz dot binary was not found. Install Graphviz and retry.", file=sys.stderr)
        return 2
    OUT.mkdir(parents=True, exist_ok=True)
    for build, name in zip(DIAGRAMS, NAMES):
        render(name, build())
        print(f"rendered {name}")
    print(f"done: {len(NAMES)} diagrams in {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

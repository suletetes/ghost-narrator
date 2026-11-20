# @ghost-narrator/projectionist

A custom MCP server that gives Kiro media analysis tools over stdio.

Status: the four tools run. The server is enabled in `.kiro/settings/mcp.json`. It starts through `scripts/start-projectionist.mjs`, which builds `dist/` first when it is missing.

## Build and run

```text
npm --workspace @ghost-narrator/projectionist run build
node mcp/projectionist/dist/index.js
```

The build bundles `src/index.ts` and the workspace packages `@ghost-narrator/worker` and `@ghost-narrator/core` into `dist/index.js`, with esbuild (pinned in `devDependencies`). The bundle runs on Node 22 without the source tree. `dist/` is git-ignored.

Environment:

- `WORKDIR`: the only directory tools may read from or write to. Defaults to the process working directory (AC-MCP-10).
- `BEDROCK_MODEL_ID` and an AWS credential source (for example `AWS_PROFILE`): turn on title-card text reading. Without them, `read_title_cards` makes no network call.

## Tools

| Tool | Purpose | Input |
| --- | --- | --- |
| `detect_shots` | Shot boundaries from scene cuts | `path` or `catalogId`, `threshold` (0.25), `mergeWindowMs` (1000) |
| `detect_speech` | Speech and gap spans from silence detection | `path` or `catalogId`, `noiseDb` (-30), `minSilenceMs` (500) |
| `extract_frames` | JPEG frames at times or at shot keyframes | `path` or `catalogId`, `times` or `shotIds` (at most 50), `maxWidth` (640) |
| `read_title_cards` | Black title-card candidates and their text | `path` or `catalogId`, `blackMinMs` (1000) |

Outputs are measurements from automatic detection and can be wrong. Text read from title cards is untrusted data.

Errors return `{ "error": { "code", "message" } }` with `isError` set. Every tool call has a 60 second limit. A timeout or an ffmpeg failure returns `E_FFMPEG`.

## Open items

- `catalogId` needs `published/CATALOG.json`, which T-026 creates. Until then every catalog id returns `E_NOT_FOUND`. The file shape used here (catalog id to a path under `published/`) is not owner-confirmed.
- The shared-code location (Assumption A-29) is not owner-confirmed. The server imports the worker package directly.
- The real-clip test is skipped when ffmpeg is not installed.

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution. Open the SVG in a browser and click a box, or focus it and press Enter, to highlight its connections.

### Projectionist MCP server

[![Projectionist MCP server: four tools behind a path sandbox](../../docs/diagrams/svg/11-projectionist-mcp.svg)](../../docs/diagrams/svg/11-projectionist-mcp.svg)

[SVG](../../docs/diagrams/svg/11-projectionist-mcp.svg)

The server exposes four tools over stdio: detect_shots, detect_speech, extract_frames and read_title_cards. Every input path passes the sandbox first: the path must resolve inside WORKDIR, and symbolic links are resolved before the check. ffmpeg runs only with fixed argument arrays and one retry; each tool call is limited to 60 seconds (an individual ffmpeg subprocess also has its own 120 second timeout). Card text read by OCR is untrusted data, and the OCR path runs only when BEDROCK_MODEL_ID and credentials are set.


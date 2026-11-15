# Diagrams

Architecture diagrams for Ghost Narrator, drawn as SVG and kept as code. Each diagram is a set of coordinates in `build.mjs`, and `svgkit.mjs` draws the icons, arrows, labels and legend.

## Open a diagram

Open any file in `svg/` in a browser to use it. Click a box, or focus it with Tab and press Enter, to highlight its connections and dim the rest. Press Escape or click the background to clear the highlight. The static images in the READMEs show the same content without the interaction.

## Regenerate

From the repository root, with Node 22:

    node docs/diagrams/build.mjs

This writes one file per diagram to `docs/diagrams/svg/`. Each SVG carries a title, a description, and a tooltip on every box, for screen readers and for hover.

To check a layout visually, run `node docs/diagrams/preview.mjs`. It renders each SVG in headless Chromium into `docs/diagrams/preview/`. That folder is not committed.

## Rules

- Labels contain no em dash and no en dash. The build refuses to write a file that has one.
- Each diagram covers code that exists. The comment above each diagram in `build.mjs` names its source.
- The edge colors mean the same thing in every diagram: dark solid for the main path, grey dashed for background work, red for refusal, teal for a permission or allowed transition. The legend at the foot of each diagram repeats this.
- Icons follow the AWS architecture style: a colored rounded square with a white glyph. Services that have no AWS icon, such as GitHub, Vercel and the local tools, use a neutral glyph.

## Index

| File | Shows | Used in |
|---|---|---|
| `svg/01-system-overview.svg` | Actors, Booth, AWS services and local tools | README, docs/ARCHITECTURE.md |
| `svg/02-analysis-pipeline.svg` | The eight worker stages and their outputs | docs/ARCHITECTURE.md, worker/README.md |
| `svg/03-worker-permissions.svg` | Worker and Booth IAM grants | docs/ARCHITECTURE.md, worker/README.md, infra/README.md |
| `svg/04-review-lifecycle.svg` | Cue status transitions (core/src/lifecycle.ts) | apps/booth/README.md, core/README.md |
| `svg/05-scheduler.svg` | Gaps, placement, unplaced cues and pauses | core/README.md |
| `svg/06-export-flow.svg` | Export gate, WebVTT, sidecar and audio mix | apps/booth/README.md |
| `svg/07-booth-routes.svg` | Request order from upload to export | apps/booth/README.md |
| `svg/08-listen-mode.svg` | Listen mode audio links and the player | apps/booth/README.md |
| `svg/09-infra-stacks.svg` | CDK stacks and what each creates | infra/README.md |
| `svg/10-ci-pipeline.svg` | CI verify job order | README.md |
| `svg/11-projectionist-mcp.svg` | MCP tools behind the path sandbox | mcp/projectionist/README.md |
| `svg/12-usher-cli.svg` | Usher lint flow and exit codes | apps/usher/README.md |
| `svg/13-trust-boundaries.svg` | Untrusted inputs and their checks | docs/ARCHITECTURE.md |
| `svg/14-data-layout.svg` | DynamoDB keys and bucket prefixes | docs/ARCHITECTURE.md |

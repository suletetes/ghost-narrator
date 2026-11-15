# Diagrams

Architecture diagrams for Ghost Narrator, kept as code. Each diagram is a Graphviz DOT source in `generate.py`, rendered to a PNG for previews and an SVG for full resolution.

## Regenerate

From the repository root, with the Graphviz `dot` binary on the PATH (`dot -V` must print a version):

    python docs/diagrams/generate.py

The script writes `docs/diagrams/img/<name>.dot`, `.png` and `.svg`. The `.dot` files are intermediate and can be kept or removed.

## Rules

- Labels contain no em dash and no en dash. The script refuses to write a label that has one.
- Each diagram covers code that exists. The comment above each diagram names its source file.
- Diagrams stay near 15 nodes. A larger system is split into views.
- The same edge colors mean the same thing everywhere: dark solid for the main path, grey dashed for background work, red for refusal, teal for a permission or allowed transition.

## Index

| File | Shows | Used in |
|---|---|---|
| `01-system-overview` | Actors, Booth, AWS services and local tools | README, docs/ARCHITECTURE.md |
| `02-analysis-pipeline` | The eight worker stages and their outputs | docs/ARCHITECTURE.md, worker/README.md |
| `03-worker-permissions` | Worker and Booth IAM grants | docs/ARCHITECTURE.md, worker/README.md, infra/README.md |
| `04-review-lifecycle` | Cue status transitions (core/src/lifecycle.ts) | apps/booth/README.md, core/README.md |
| `05-scheduler` | Gaps, placement, unplaced cues and pauses | core/README.md |
| `06-export-flow` | Export gate, WebVTT, sidecar and audio mix | apps/booth/README.md |
| `07-booth-routes` | Request order from upload to export | apps/booth/README.md |
| `08-listen-mode` | Listen mode audio links and the player | apps/booth/README.md |
| `09-infra-stacks` | CDK stacks and what each creates | infra/README.md |
| `10-ci-pipeline` | CI verify job order | README.md |
| `11-projectionist-mcp` | MCP tools behind the path sandbox | mcp/projectionist/README.md |
| `12-usher-cli` | Usher lint flow and exit codes | apps/usher/README.md |
| `13-trust-boundaries` | Untrusted inputs and their checks | docs/ARCHITECTURE.md |
| `14-data-layout` | DynamoDB keys and bucket prefixes | docs/ARCHITECTURE.md |

# @ghost-narrator/usher

The Usher: a CLI, a Kiro hook and a Kiro Power that find videos without an audio description track.

Status: pre-alpha. The `usher lint` CLI, the Kiro hook that runs it and the Kiro Power files exist. The lint checks markup only. It does not test conformance to any standard.

## What exists

| Item | Where | Notes |
| --- | --- | --- |
| CLI `usher lint [paths...]` | `src/cli.ts`, `src/rules/videoDescriptionTrack.ts`, `src/parse/` | Reads `.html`, `.jsx` and `.tsx` files (`--ext` changes the set). A directory is walked, skipping `node_modules`, `.next`, `dist` and `.git`. Flags: `--json`, `--ext`, `--ignore <glob>`. Reports each `<video>` that has no `<track kind="descriptions">` and no documented alternative |
| Run it | `npm run usher:lint -- <paths>` | Exit code 1 means a video failed the check. The dogfood run is in `evidence/usher/` |
| Kiro hook | `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | Runs when an HTML, JSX or TSX file is saved. Asks the agent to run `usher:lint` on that file and report the output. Reports only and does not edit the file |
| Kiro Power | `power/POWER.md`, `power/steering/usage.md` | Describes the checks and their limits for agents. No publication to a Power registry is recorded |
| Booth page | `apps/booth/app/usher/page.tsx` | Shows the terminal output format |

Limits: the rule reads markup only. It does not run the page, and it cannot see props that set the track at run time. The full list is in `power/POWER.md`, under "What it does not check".

## Diagrams

The diagrams are SVG files in `docs/diagrams/svg/`. Each image links to its SVG for full resolution. Open the SVG in a browser and click a box, or focus it and press Enter, to highlight its connections.

### Usher lint

[![Usher: find videos without an audio description track](../../docs/diagrams/svg/12-usher-cli.svg)](../../docs/diagrams/svg/12-usher-cli.svg)

[SVG](../../docs/diagrams/svg/12-usher-cli.svg)

usher lint walks the paths you give it, reads .html, .jsx and .tsx files, skips node_modules, .git, dist and symbolic links, and checks each video element for a description track or a documented alternative. Exit codes: 0 when clean, 1 when there is a finding, 2 for a usage or path error. The report says it checks markup only, because a present track does not prove the description is good.


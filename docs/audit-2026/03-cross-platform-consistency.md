# Cross-platform consistency report

Status: describes the repository on 2026-11-12. The surface rows in section 1 (lines 13 to 17, for the Booth, the CLI, the MCP server, the worker and infra) are the 2026-11-12 state. The repository has grown since: the Booth has nine pages, `apps/usher/src` has source modules, `worker/src` has 31 files, `mcp/projectionist/src/tools` has four tool modules and an index, and `infra/src/stacks` has five stacks. The section 2 cells that say a surface is Absent or Placeholder were written on the same date. Check each one against the repository before relying on it. Two of them still hold: the CLI cell in the terminology row (line 41) and the CLI and MCP cells in the idempotency and conflict row (line 53).

Part 3 of the 2026 audit. It compares the surfaces of Ghost Narrator against one another and against the written specs. Gap ids (GAP-nnn) refer to [`02-findings.md`](02-findings.md). Everything here is a reading of files in the repository. Nothing was run in a browser, on a device or against AWS, because none of those exist yet.

**Citation note on removed files:** Paths under `ghost-narrator-ui/` below point at the 2026-11-12 repository. That folder was later removed, so those paths are historical and not readable sources. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. The current UI design spec is `docs/audit-2026/04-ui-design-spec.md` and parts `04a` to `04d`. `ghost-narrator-ui/STITCH_PROMPT.md` was a Stitch screen prompt pack and has no replacement in the repository; it was removed with the `stitch_ghostnarrator/` export folder.

## 1. How to read this report

Surfaces compared:

| Surface | Where it lives | What exists today |
| --- | --- | --- |
| Booth web | `apps/booth` | One static page, a layout, a stylesheet and a token copy. No review studio |
| CLI (Usher) | `apps/usher` | A one-line placeholder constant. Spec in `.kiro/specs/usher-cli` |
| MCP (Projectionist) | `mcp/projectionist` | Four tool names in a constant. Spec in `.kiro/specs/projectionist-mcp` |
| Worker and API | `worker`, `core`, Booth API routes (none exist) | `worker` is a placeholder constant. `core` holds type shapes only. No API route exists |
| Infra | `infra` | A placeholder constant. No CDK stack, nothing deployed |
| Mobile | none | Absent. No mobile app is specified. The handheld path is the responsive Booth (screen S15 in `ghost-narrator-ui/STITCH_PROMPT.md`, section 8 of `ghost-narrator-ui/ui.md`) |

Cell values, used for every cell in the matrix:

| Value | Meaning |
| --- | --- |
| Specified | A written spec or steering file defines it for this surface, and it agrees with the other surfaces that touch it |
| Placeholder | A file names it or declares a shape, but no behavior or detail is defined |
| Absent | No file defines it for this surface |
| Contradicted | Two files define it differently for this surface, or code disagrees with a spec. The gap id is given |

## 2. Surface matrix

Each cell reads `Value: source`. Paths are relative to the repository root.

### 2.1 Specs, tokens, copy and terminology

| Dimension | Booth web | CLI (Usher) | MCP (Projectionist) | Worker and API | Infra | Mobile |
| --- | --- | --- | --- | --- | --- | --- |
| Governing spec | Specified: `.kiro/specs/booth-studio`, `ghost-narrator-ui/ui.md` | Specified: `.kiro/specs/usher-cli` | Specified: `.kiro/specs/projectionist-mcp` | Specified: `.kiro/specs/projectionist-core`, `.kiro/specs/ghost-narrator/design.md` | Specified: `.kiro/steering/aws.md`, umbrella design | Absent: GAP-044 |
| Design tokens | Contradicted: `apps/booth/app/tokens.css` is a synced copy and matches (`npm run tokens:check`), but `ui.md` names a Tailwind token `text-status-draft` that no token file defines; see section 4 and GAP-035, GAP-049 | Absent: terminal output has no tokens; only `NO_COLOR` is mentioned in `ui.md` section 10 | Absent | Absent | Absent | Absent: a native shell has no token spec (see `04a-ui-tokens.md`) |
| Typography | Specified: `ghost-narrator-ui/DESIGN.md` section 4. Contradicted in the shell, which loads only weights 400 and 500: `apps/booth/app/layout.tsx`, GAP-046 | Absent | Absent | Absent | Absent | Absent |
| Copy voice | Specified: `.kiro/steering/writing-style.md`, `ui.md` section 7 | Specified: `ui.md` section 10 | Placeholder: error shape only, `.kiro/specs/projectionist-mcp/design.md` line 52 | Placeholder: error taxonomy in `ui.md` section 9 | Absent | Absent |
| Terminology (cue, draft, approved, extended, rejected) | Contradicted: Title case in `ui.md` section 18, lower case in `core/src/index.ts` `CueStatus`; restore and revert have no `DecisionAction`: GAP-010, GAP-011 | Absent: Usher does not handle cues; its finding wording is its own | Absent: tools return shots, speech spans, frames and title cards, not cues | Contradicted: `core` has four statuses and four actions, the UI has five actions: GAP-010, GAP-011 | Absent | Absent |
| Pipeline stage names | Contradicted: seven stages in `ui.md` section 4, the measure stage is omitted: GAP-020 | Absent | Placeholder: four tool names | Contradicted: stage order differs across five documents: GAP-020 | Absent | Absent |
| Timecode format | Contradicted: `HH:MM:SS:FF` in `ui.md`, integer milliseconds in `core`, no frame rate captured: GAP-021, GAP-054 | Absent: findings use `path:line:col` | Absent: milliseconds in JSON are assumed, not specified | Contradicted: same as Booth, GAP-021 | Absent | Absent |

### 2.2 Roles, errors, lifecycle

| Dimension | Booth web | CLI (Usher) | MCP (Projectionist) | Worker and API | Infra | Mobile |
| --- | --- | --- | --- | --- | --- | --- |
| Roles | Contradicted: describer, reviewer, judge and developer are named in `ui.md` section 1, but no identity or authorization model exists: GAP-005, GAP-006 | Specified: no roles, runs as the local user, never writes to scanned files: `.kiro/specs/usher-cli/design.md` | Specified: runs as a local tool inside a sandbox directory: `.kiro/specs/projectionist-mcp/design.md` line 31 | Contradicted: the system actor is barred from approving, but nothing authenticates the human actor: GAP-005 | Placeholder: IAM roles and GitHub OIDC named, none created: `infra/README.md` | Absent |
| Error vocabulary | Specified: `E_` codes with plain messages, `ui.md` section 9. Missing codes for conflict, expiry and audio failure: GAP-028, GAP-025 | Contradicted: exit codes 0, 1, 2 agree with `ui.md` section 10, but the CLI has no `E_` codes and the S14 usage line omits `lint`: GAP-051 | Specified: `{ "error": { "code", "message" } }` using the shared taxonomy, no correlation id | Specified: `{ error: { code, message, correlationId } }` and an HTTP status map, `ui.md` section 12 | Absent | Absent |
| Status lifecycle | Contradicted: Undo toasts promised for approve, reject and edit, the lifecycle has no un-approve: GAP-011 | Absent | Absent | Specified: transition table in `.kiro/specs/ghost-narrator/design.md` section 5; conflicts with the UI on restore and undo: GAP-011, GAP-009 | Absent | Absent |
| Project lifecycle | Contradicted: UI shows seven stages, `ProjectState` has five values: `core/src/index.ts`, GAP-020 | Absent | Absent | Placeholder: `ProjectState` exists, nothing writes it, no orchestrator owns the run: GAP-004 | Absent | Absent |
| Idempotency and conflict | Placeholder: idempotency key mentioned, no version field and no conflict state: GAP-028 | Absent | Absent | Placeholder: same | Absent | Absent |

### 2.3 Accessibility, responsiveness, infra configuration

| Dimension | Booth web | CLI (Usher) | MCP (Projectionist) | Worker and API | Infra | Mobile |
| --- | --- | --- | --- | --- | --- | --- |
| Accessibility claim | Specified: WCAG 2.2 AA as a diagnostic, no conformance claim: `.kiro/steering/accessibility.md`. Contradicted on the timeline target size, the timeline equivalent and Listen mode keys: GAP-027, GAP-050, GAP-024 | Specified: output never says compliant or conformant: `ui.md` section 10. Contradicted on `aria-describedby` as an alternative: GAP-041 | Absent | Absent | Absent | Absent |
| Shell accessibility | Contradicted: the page has no skip link, landmarks beyond `main`, live region host or error pages: `apps/booth/app/layout.tsx`, `apps/booth/app/page.tsx`, GAP-034 | Specified: no color-only meaning, `NO_COLOR`, not a terminal check: `ui.md` section 10 | Absent | Absent | Absent | Absent |
| Responsive or device behavior | Specified: four breakpoints in `ui.md` section 8. Contradicted: no browser matrix and no start accuracy target: GAP-044 | Specified: text and `--json` output | Absent | Absent | Absent | Absent: GAP-044 |
| Theme | Specified: dark default, light first class, system follow: `ghost-narrator-ui/tokens.css`. Placeholder: the settings control is only a mention in `DESIGN.md` section 10 | Specified: color optional | Absent | Absent | Absent | Absent |
| Reduced motion | Specified: tokens zero durations, equivalents in `ui.md` section 15.10 | Absent: not applicable | Absent | Absent | Absent | Absent |
| Config and secrets | Placeholder: `.env.example` names only, no keys in repo: `.kiro/steering/security.md` | Contradicted: the MCP config lists an `S3_BUCKET` name for a local tool: `.kiro/settings/mcp.json`, GAP-051 | Contradicted: same entry | Placeholder: region, model id and bucket names come from the environment: `.kiro/steering/aws.md` line 34 | Placeholder: CDK scaffold, budget alarms at 25 and 50 USD are an Assumption: `infra/README.md`, `docs/COST.md` | Absent |
| Hosting and abuse control | Contradicted: free access promise rests on manual action: GAP-042 | Absent | Absent | Placeholder: invite code or daily cap in `ui.md` section 6, no owner for the cap store: GAP-039, GAP-042 | Placeholder | Absent |
| Evidence of behavior | Absent: no axe run, no keyboard pass, no screen reader pass: GAP-024 | Absent | Absent | Absent | Absent | Absent |

## 3. Terminology table

One term per concept. The spec column is the spelling the UI must show. The code column is what `core/src/index.ts` declares. Where they differ, the UI spec (`04c-ui-journeys.md`) fixes the mapping and the discrepancy stays a finding.

| Concept | UI word | Code identifier | Where it differs | Gap |
| --- | --- | --- | --- | --- |
| One description line | Cue | `Cue` | Same | none |
| Machine text, unreviewed | Draft | `"draft"` | Case only | none |
| Human approved, standard | Approved | `"approved"` | Case only | none |
| Human approved as pause | Extended | `"extended"` | Case only | none |
| Human refused | Rejected | `"rejected"` | Case only | none |
| Return Approved or Extended to Draft | Edit (text change) | `DecisionAction "edit"` | The UI also promises Undo for approve, which no action implements | GAP-011 |
| Return Rejected to Draft | Restore to draft | none | `DecisionAction` has no restore | GAP-010 |
| Return Extended to Approved | Revert to standard | `"approve"` applied to an extended cue | Reuses `approve`, so the audit log cannot tell revert from approve | GAP-010 |
| Scheduler success | Placed | `PlacedCue` | Same | none |
| Scheduler failure | Unplaced | `Schedule.unplaced` | The reason (`no-gap` and three more) is not in `Schedule` | GAP-010 |
| Free time for a cue | Gap | `Gap` with `kind` | UI treats the kinds as one word | none |
| Title card read aloud | Read-aloud block | `ReadAloud` | Same | none |
| Pause in playback | Pause, Extended pause | `Pause` | UI says both | none |
| Decision step | Review gate | none | Concept only | none |
| Pipeline stage | Probe, Shots, Title cards, Speech map, Drafts, Critic, Schedule | `ProjectState` has five values | Measure stage missing in the UI, stage names are not types | GAP-020 |
| Studio | Booth (subtitle: Studio for reviewing descriptions) | `apps/booth` | Same | none |
| Scheduler library | Projectionist (subtitle: Scheduler library) | `mcp/projectionist` is a media-tool MCP server | The same name covers an MCP server in the repo layout and a scheduler in `ui.md` section 7 | GAP-051 |
| Description checker | Usher (subtitle: Command line check for description tracks) | `apps/usher` | Same | none |

## 4. Token drift table

Sources compared: the source of truth `ghost-narrator-ui/tokens.css`, the Booth copy `apps/booth/app/tokens.css`, `ghost-narrator-ui/ui.md` and `ghost-narrator-ui/DESIGN.md`. Checked by diff, by extracting every six digit hex value from each file, and by running `npm run tokens:check` and `npm run ui:contrast` (58 pairs checked, 0 failing, tokens copy matches).

| Item | `tokens.css` | Booth `tokens.css` | `ui.md` | `DESIGN.md` | Result |
| --- | --- | --- | --- | --- | --- |
| Hex values (dark and light) | 44 distinct values | Same 44 | 6 values quoted in a summary table, all present in the source | All 44 present | No drift |
| Tailwind `@theme inline` block | Present, lines 255 to 304 | Absent by design | Mentions names `bg-surface-2`, `text-fg`, `text-status-draft` | Section 11 lists names, and the import path | Drift: `text-status-draft` is not defined in the `@theme` block. Booth has no Tailwind installed: GAP-035 |
| Tailwind import instruction | Header says import `../../../ghost-narrator-ui/tokens.css` | Booth imports its own copy | Not stated | States the cross-directory import | Contradicted: two instructions for one file: GAP-035 |
| Surface range | Five steps `#121110` to `#2b2825` | Same | "Five steps from `#121110` to `#2b2825`" | Same | No drift |
| Surface range in the ADR | Not applicable | Not applicable | Not applicable | Not applicable | Drift: `docs/adr/0009-visual-identity.md` says neutrals run from `#121110` to `#1b1917` "and two more steps". The accepted record is stale against the five-step table: GAP-049 |
| Forced colors rule order | Forced colors block precedes the base `:focus-visible` rule | Same | Not stated | Says the ring becomes `Highlight` | Contradicted by cascade order, behavior untested: GAP-047 |
| Meaning color rule | Green, red used for fits and unplaced too | Same | Same | Same | Contradicted by `.kiro/steering/frontend.md` ("green only for Approved, red only for Rejected and errors"): GAP-049. Since 2026-11-14 that file gives green to Approved, Placed and fits, and red to Rejected, errors and Unplaced (line 26), so this row no longer holds. |
| Serif scope | `--gn-font-display` token | Same | Display and empty-state headings only (UD-013) | Same | The prompt pack allows more uses: GAP-049, GAP-029 |
| Motion tokens | 60, 100, 160, 240, 280 ms, two easings | Same | Same values | Same | No drift. Settling uses 280 ms, but the dialog and palette open at 240 ms with the standard curve |
| Focus ring | 2 px, 2 px offset | Same | Same | Same | No drift |
| Row height, target sizes | 56 px, 24 px, 44 px | Same | Same | Same | No drift |
| Contrast pair coverage | Surfaces 3 and 4 not covered for meaning colors | Same | Not stated | 58 pairs recorded | Coverage gap, all computed pairs pass: GAP-045 |
| Booth stylesheet | Not applicable | Global element selectors, weights 400 and 500 only in the layout imports | Cue text is 400, headings 600, micro-labels 600 | Same weights listed | Contradicted on 2026-11-12: weight 600 was never loaded: `apps/booth/app/layout.tsx`, GAP-046. Since 2026-11-14 `layout.tsx` imports Plex Sans 600 (line 3), so that part of the row no longer holds. |

## 5. Findings that follow from this report

No new gap ids are created. Each row above points to an existing finding, and the cells marked Absent are expected for a pre-alpha repository. The cells that matter for the next phase:

1. Contradicted lifecycle and terminology cells (GAP-010, GAP-011) block a UI spec that promises Undo. `04c-ui-journeys.md` therefore specifies the Undo behavior the lifecycle allows and marks the rest as open decisions with an owner.
2. The token drift rows are all documentation or coverage drift. No hex value differs between files. Changes proposed in `04a-ui-tokens.md` need `ghost-narrator-ui/tokens.css` edited first and then `npm run tokens:sync`. This report changes no token.
3. The mobile column is Absent in every row. `04a-ui-tokens.md` and `04c-ui-journeys.md` specify the responsive Booth and the rules a future native shell would follow, without claiming such a shell exists.

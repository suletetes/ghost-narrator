# Audit 2026, part 02: findings register

Status: audit result, with a status line per finding added after the fix pass. This file is the register as written on 2026-11-12; the Status lines record what changed afterwards. Part 00 is [`00-confirmation-and-inventory.md`](00-confirmation-and-inventory.md). Findings use the id prefix GAP so they do not collide with the AUD ids in `docs/AUDIT.md`.

**Citation note on removed files:** Paths under `ghost-narrator-ui/` in the location fields below point at the 2026-11-12 repository. That folder was later removed, so those paths and their line numbers are historical and not readable sources. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. The current UI design spec is `docs/audit-2026/04-ui-design-spec.md` and parts `04a` to `04d`. `ghost-narrator-ui/STITCH_PROMPT.md` was a Stitch screen prompt pack and has no replacement in the repository; it was removed with the `stitch_ghostnarrator/` export folder.

## 1. How to read this register

Every finding has the same six fields: exact location (file and line range), requirement or good practice, what exists or is missing, severity, concrete demo impact and a recommended fix written in prose. Findings are ordered Critical, High, Medium, Low, and within a level in the order I judged them to matter for the hackathon.

The evidence base is a full read, in chunks without truncation, of: `ghost-narrator-ui/ui.md`, `DESIGN.md`, `STITCH_PROMPT.md`, `UI_AUDIT_PROMPT.md`, `tokens.css`; the umbrella `requirements.md`, `design.md` and `tasks.md`; every file in `booth-studio`, `usher-cli`, `projectionist-core` and `projectionist-mcp`; all eleven files in `.kiro/steering/`; `docs/ARCHITECTURE.md`, `SECURITY-MODEL.md`, `ACCESSIBILITY.md`, `DEMO-SCRIPT.md`, `GATE.md`, `RUNBOOK.md`, `SUBMISSION-CHECKLIST.md`, `TESTING.md`; ADR 0007 and 0009; every file in `apps/booth/app/`; and the placeholder `src/index.ts` files. Line numbers were taken from numbered listings of those files. Files outside that list, or read only in part (for example `ghost-narrator-ui/REVIEW_LOG.md` past its first 40 lines, `docs/COST.md`, `docs/GATE-TASKS.md`, `traceability.md`, `IMPLEMENTATION_PROMPT.md`, the agent files and the hooks other than the two quoted), support no finding.

Nothing was run in a browser and no screen reader was used, because the studio does not exist. Where a finding concerns behavior (for example screen reader key handling or forced colors) it is marked as not tested. The contrast ratios quoted in the contrast coverage finding were computed by hand from the hex values in `tokens.css`, and they describe tokens, not a running page. No external link was fetched.

## 2. Severity scale

| Severity | Meaning in this register |
|---|---|
| Critical | The submission cannot show a working demo, or cannot decide whether to continue, unless this is resolved. |
| High | A promised guarantee is unenforceable, two specs cannot both be built, or a demo moment has no specification. |
| Medium | A real contradiction, gap or risk with a clear fix that will cost time if found late. |
| Low | Drift, stale text, coverage gaps or polish. |

## 3. Counts

| Severity | Findings |
|---|---|
| Critical | 3 |
| High | 13 |
| Medium | 28 |
| Low | 12 |
| Total | 56 |

## 3a. Status after the fix pass

Each finding has a `Status` line. The counts below are tallied from those lines. Statuses follow the commits on this branch (`git log fe1884b..HEAD`) and what was run. Nothing here is a gate result, a browser test or a screen reader test.

| Status | Meaning | Findings |
|---|---|---|
| Fixed | The change is committed and checked by the repository checks. Where only the spec or only the contracts changed, the line says so. | 19 |
| Partially fixed | Some of the finding is fixed. The line states what remains. | 18 |
| Open | Nothing fixed by this pass. The line states why. | 4 |
| Owner decision needed | An agent cannot decide this. A proposal or lowest-risk choice may be recorded, and the owner must confirm. | 15 |
| Total | | 56 |

Ids by status:

- Fixed: GAP-004, GAP-009, GAP-010, GAP-016, GAP-017, GAP-019, GAP-020, GAP-021, GAP-022, GAP-037, GAP-041, GAP-043, GAP-045, GAP-046, GAP-047, GAP-048, GAP-050, GAP-051, GAP-053
- Partially fixed: GAP-001, GAP-002, GAP-005, GAP-006, GAP-014, GAP-015, GAP-018, GAP-029, GAP-030, GAP-031, GAP-034, GAP-038, GAP-039, GAP-040, GAP-042, GAP-049, GAP-052, GAP-056
- Open: GAP-007, GAP-008, GAP-032, GAP-033
- Owner decision needed: GAP-003, GAP-011, GAP-012, GAP-013, GAP-023, GAP-024, GAP-025, GAP-026, GAP-027, GAP-028, GAP-035, GAP-036, GAP-044, GAP-054, GAP-055

## 4. Index

| Id | Severity | Area | Finding |
|---|---|---|---|
| GAP-001 | Critical | Demo risk | The 2026-11-13 gate has not run, and its prerequisites depend on each other in a loop |
| GAP-002 | Critical | Missing features | No requirement area has behavior code: the studio is one static page |
| GAP-003 | Critical | Demo risk | The demo data path is empty and the film print rights are unresolved |
| GAP-004 | High | API mismatch | Nothing owns the analysis run: no orchestrator, no progress writer, two conflicting diagrams |
| GAP-005 | High | Role and permission | The approval gate is not enforceable: no identity or authorization model exists |
| GAP-006 | High | Role and permission | No project ownership or visitor isolation: the project id is the only boundary |
| GAP-007 | High | Demo risk | Model choice, AWS access and cost per minute are undecided or unmeasured |
| GAP-008 | High | Demo risk | The schedule has no slack on the critical path |
| GAP-009 | High | Spec contradiction | The approve guard needs a measured duration, but the sequence measures after approval |
| GAP-010 | High | API mismatch | The domain contracts lack data that screens and audit records require |
| GAP-011 | High | UI contradiction | The UI promises Undo and a reject reason that the lifecycle does not allow |
| GAP-012 | High | Navigation and keyboard | The gap editor and the drag moment in the demo are undefined and have no keyboard path |
| GAP-013 | High | Demo risk | The competition category is undecided and its decision is scheduled too late |
| GAP-014 | High | Demo risk | No recorded Kiro run exists, so the Kiro usage story is configuration only |
| GAP-015 | High | Demo risk | The demo script is not feasible as written |
| GAP-016 | High | Undefined state | Replacing a cue with a shorter version has no defined data behavior |
| GAP-017 | Medium | Spec contradiction | The scheduler is pure, yet its policy includes asking the critic |
| GAP-018 | Medium | Spec contradiction | The dynamic program option can break property P4 |
| GAP-019 | Medium | Task graph | PC-T05 requires pause properties that PC-T06 builds later |
| GAP-020 | Medium | Spec contradiction | Pipeline stage order differs across five documents, and the UI omits the measure stage |
| GAP-021 | Medium | API mismatch | Frame rate is never captured, yet the UI is frame based |
| GAP-022 | Medium | Missing feature | The cast list that drafting needs has no entry point |
| GAP-023 | Medium | Accessibility | Captions for the clip's own dialogue are not produced or required |
| GAP-024 | Medium | Accessibility | Listen mode letter shortcuts may collide with screen reader navigation keys, and this was not tested |
| GAP-025 | Medium | Undefined state | Cue audio URLs expire in minutes, but Listen mode plays for the whole clip |
| GAP-026 | Medium | Missing feature | Extended pause playback is undecided, though Listen mode, export and the demo rely on it |
| GAP-027 | Medium | Accessibility | Timeline blocks for short cues cannot meet the 24 pixel target rule |
| GAP-028 | Medium | Undefined state | Failure, cancel and conflict states are missing from the screen specs |
| GAP-029 | Medium | UI contradiction | Stitch prompts contradict ui.md on several interactions |
| GAP-030 | Medium | UI contradiction | Settings scope and voice type differ from the requirements and the cost basis |
| GAP-031 | Medium | Spec contradiction | Square bracket keys mean different things in the Booth design and in ui.md |
| GAP-032 | Medium | API mismatch | The endpoint inventory is incomplete and ui.md claims it is complete |
| GAP-033 | Medium | Missing feature | Several designed UI features have no owner task |
| GAP-034 | Medium | Accessibility | The Booth shell has no skip link, landmarks, live region host, error pages or security headers |
| GAP-035 | Medium | Spec drift | Steering requires Tailwind, shadcn and base-ui, but none is installed and the token import instructions disagree |
| GAP-036 | Medium | Spec drift | Workflow and Dependabot files are on main, against the steering rule and against docs/AUDIT.md |
| GAP-037 | Medium | Spec drift | Counts in docs/AUDIT.md and README.md are out of date |
| GAP-038 | Medium | Honesty | Measured scene filter numbers appear in three documents with no raw data |
| GAP-039 | Medium | Role and permission | Security steering requires controls that no requirement or screen covers |
| GAP-040 | Medium | Role and permission | The security model omits several threats and carries stale references |
| GAP-041 | Medium | Spec contradiction | Usher treats aria-describedby as a documented alternative, which will hide real gaps |
| GAP-042 | Medium | Demo risk | Hosting and abuse controls leave the free access promise to manual action |
| GAP-043 | Medium | Demo risk | Submission deadlines and optional prizes are not tasks |
| GAP-044 | Medium | Cross platform | There is no supported browser matrix, and mobile is limited to a responsive layout |
| GAP-045 | Low | Accessibility | The contrast gate omits pairs used on surfaces 3 and 4 and on dialogs |
| GAP-046 | Low | Code quality | The Booth stylesheet uses global element selectors and loads only some font weights |
| GAP-047 | Low | Accessibility | In the token file the forced colors rule is overridden by the base focus rule |
| GAP-048 | Low | Spec drift | Stale wording and file names in the task and requirement documents |
| GAP-049 | Low | UI contradiction | Visual rules differ between steering, ADR, DESIGN, ui.md and the prompts |
| GAP-050 | Low | Spec contradiction | Accessibility steering differs from the requirement on the timeline equivalent and playback |
| GAP-051 | Low | Cross platform | Usher command wording and configuration drift between surfaces |
| GAP-052 | Low | Navigation and keyboard | Single key overload and key repeat rules are not defined for the review keys |
| GAP-053 | Low | Spec drift | Cross references to ids and ranges are wrong in several documents |
| GAP-054 | Low | Undefined state | Time display rules are undefined |
| GAP-055 | Low | Accessibility | Live region traffic is not budgeted |
| GAP-056 | Low | Honesty | External facts in copy were not re-verified here |

## 5. Hunt coverage

Each hunt category from the audit brief is listed with the findings that answer it. A line that says checked, none found names what was inspected.

- **Spec-to-reality drift.** Findings GAP-037, GAP-048, GAP-036, GAP-035, GAP-038, GAP-053. `docs/AUDIT.md` severity counts were recomputed from its table: 68 rows, 6 High, 31 Medium, 31 Low, 5 Open, which match its text; only its test and link counts are stale (GAP-037). `KIRO_USAGE.md` rows for hooks (10 files), agents (6) and steering (11) match the tree; the commit ids in that file were not each checked. The `.github/workflows` on main against `git-workflow.md` is GAP-036.
- **Missing or partial features.** Findings GAP-002, GAP-003, GAP-022, GAP-023, GAP-026, GAP-033, GAP-012, GAP-021. Every requirement area has no behavior code (GAP-002). Booth pages from T-022 are not built (GAP-002). The scheduler and the WebVTT codec are not implemented (GAP-002).
- **Navigation, back paths and dead ends.** Findings GAP-012, GAP-016, GAP-028, GAP-033. Checked, none found for the global shell: the `ui.md` global shell section (about lines 92 to 101) gives a skip link, a header with navigation on every route, a project secondary navigation and a breadcrumb, and the page map (line 586) lists a not found page, so a visitor can always return to Projects or Home. The dead ends are the unowned error pages, the cue replacement flow, the gap editor and the focus target after leaving Listen mode.
- **Role and permission gaps across API, web, CLI and MCP.** Findings GAP-005, GAP-006, GAP-039, GAP-040. Who can approve: GAP-005. Share links: checked, none found, because no document specifies a share or public link feature (a search of the specs, `ui.md` and `docs/` finds only the Stitch note that forbids a share to social row). Usher: checked, none found beyond GAP-041, because the CLI never writes to files (AC-USH-8). MCP: checked, none found: `.kiro/settings/mcp.json` has empty `autoApprove` lists on lines 8 and 18, the Projectionist entry is disabled, and the context7 server is pinned to a version, which matches `security.md` lines 30 to 31.
- **UI states per screen.** Findings GAP-028, GAP-025, GAP-029, GAP-016 and the matrix in section 6.
- **Contradictions across ui.md, DESIGN.md, STITCH_PROMPT.md, tokens.css, the Booth token copy, ADR 0009, accessibility.md and ACCESSIBILITY.md.** Findings GAP-029, GAP-030, GAP-031, GAP-049, GAP-050, GAP-035, GAP-047, GAP-053, GAP-020. Booth `app/tokens.css` against the source `tokens.css`: checked, none found; a diff shows only the Tailwind `@theme` block (source lines 255 to 304) missing from the copy, which is the documented design, and `npm run tokens:check` passed at baseline.
- **API mismatches between design contracts and the placeholder packages.** Findings GAP-010, GAP-032, GAP-004, GAP-021, GAP-009, GAP-022.
- **Accessibility failures.** Findings GAP-027, GAP-024, GAP-023, GAP-045, GAP-047, GAP-034, GAP-055, GAP-052, GAP-012. Contrast pairs: checked, none failing; the 58 recorded pairs pass and the extra pairs I computed pass (see GAP-045). Reduced motion: checked, none found; `tokens.css` lines 224 to 240 zero the motion tokens and `ui.md` section 15.10 gives an equivalent for each motion. Focus ring: specified at 2 pixels with 2 pixel offset and 3:1 or better against all surfaces. Keyboard alternative to drag: Alt arrow preview exists for cue blocks; the gap case is GAP-012. Captions on the studio: GAP-023.
- **Undefined states.** Findings GAP-028, GAP-054, GAP-016, GAP-025, GAP-009.
- **Cross-platform inconsistency.** Findings GAP-044, GAP-051. There is no mobile app and none is specified: the handheld path is the responsive Booth (S15), and the CLI and MCP are the other surfaces. Checked, none found for exit codes: `ui.md` section 10 and `usher-cli/design.md` line 44 agree on 0, 1 and 2.
- **Hackathon demo risks.** Findings GAP-001, GAP-002, GAP-003, GAP-008, GAP-014, GAP-015, GAP-013, GAP-007, GAP-043, GAP-042. The timeline in `timing.md` against reality is GAP-008. The proof counter reads Property tests: not run yet, and that is correct today (GAP-014). Category undecided (GAP-013). Hosting and cost (GAP-042). Bedrock model id (GAP-007). Rights for the film print (GAP-003).

## 6. State coverage by screen

Coverage is judged against `ghost-narrator-ui/ui.md`. Specified means the document defines the state for that screen. Generic means only the global pattern in ui.md section 5 or section 7 applies. Prompt only means the Stitch prompts show it and ui.md does not. Missing means neither defines it. Not applicable is used for static pages.

| Screen | Loading | Empty | Error | Success | Partial | Offline |
|---|---|---|---|---|---|---|
| Home and About | Not applicable | Not applicable | Generic | Not applicable | Not applicable | Generic |
| Demo | Missing | Missing | Missing | Specified (flow 8) | Missing | Specified (only if cached) |
| Projects and upload | Generic | Specified (15.8) | Specified (upload codes), interruption missing | Specified (flow 1) | Missing | Generic |
| Studio, analysis | Specified (stage list) | Specified (15.8) | Specified (per stage code) | Specified (flow 2) | Specified (banner pattern) | Generic |
| Studio, review | Generic | Specified (15.8) | Specified (15.5), conflict missing | Specified (flow 3) | Specified (3 of 12 drafts) | Generic |
| Settings dialog | Missing | Not applicable | Missing | Prompt only | Missing (re-measure partly fails) | Generic |
| Listen mode | Missing | Missing (no Approved cue) | Missing (audio unavailable) | Specified (flow 5) | Missing | Missing |
| Export | Prompt only | Missing (no approved cue) | Specified (flow 6 codes) | Specified (flow 6) | Missing (VTT ready, mix failed) | Generic |
| Audit log | Generic | Prompt only | Prompt only | Specified (flow 7) | Missing | Generic |
| Delete project | Missing | Not applicable | Missing (partial deletion) | Missing (where focus goes) | Missing | Generic |
| Not found and error pages | Not applicable | Not applicable | Listed as P09 and P10 only | Not applicable | Not applicable | Not applicable |

## 7. Findings

### GAP-001: The 2026-11-13 gate has not run, and its prerequisites depend on each other in a loop

- **Status:** Partially fixed. PC-T14 breaks the gate dependency loop (0662ce8) and ADR 0010 records the gate date options as Proposed (1ea1a62). The gate has not run and no Result cell is filled. Owner must confirm run as written or move the date.
- **Severity:** Critical
- **Area:** Demo risk
- **Location:** `docs/GATE.md` lines 3, 15 to 23 (Result, Date and Pass cells blank), 29, 33 to 38 (decision rule). `.kiro/specs/ghost-narrator/tasks.md` lines 66 to 73 (T-013), 102 to 118 (T-017, T-018), 131 to 138 (T-020). `README.md` line 7.
- **Requirement or good practice:** Gate items G1 to G7 and the decision rule; honesty steering rule 1 (no result without a run); REQ-PRD-006.
- **What exists or is missing:** Every result cell is empty. `evidence/gate/` does not exist: `evidence/` holds `README.md`, `HOW-TO-RECORD.md` and `runs/` (script logs only). T-017 (gate G4) depends on PC-T02, PC-T04 and PC-T05, none started, and tasks.md lists those same tasks as the files of T-020. T-020 depends on T-018, and T-018 depends on T-017, so the chain returns to its start. T-013 (AWS access and model choice) is a manual maintainer task with no recorded outcome. `core/test/properties.test.ts`, the command named by G4, does not exist. The audit was run on 2026-11-12, one day before the gate.
- **Demo impact:** Decision rule 2 sends the project to the fallback ("The Ferryman", `docs/strategy/the-ferryman.md`, a plan with no code) if any of G1 to G5 fails, and rule 4 counts a borderline result as a fail. With no pipeline, no recorded Bedrock access and no scheduler, G1, G3, G4 and G5 cannot pass on the gate date under the gate's own measurement rules. The plan therefore forces the fallback, or forces the thresholds to be rewritten after the fact, which line 13 forbids.
- **Recommended fix:** Decide today, in writing and before any result is known, whether the gate date moves or each gate item is narrowed (GATE.md line 29 already allows a minimal scheduler and codec for G4). Record the choice as a decision id. Break the loop by giving the minimal scheduler and codec spike its own task id that T-017 depends on and that T-020 later completes, and make T-018 depend on gate tasks only. Run T-013 first because G1, G3, G5 and G6 all need model access. Fill the gate table only from saved files.

### GAP-002: No requirement area has behavior code: the studio is one static page

- **Status:** Partially fixed. Core contracts, lifecycle, authz, scheduler and WebVTT codec exist (f61297d, 9e06d79, 91c0907, 3f267d1, 3b07425), with a worker transition handler (b471b44) and a fixture-backed Studio review slice (6baa5b5). The export builder, Listen mode, analysis stages and upload are not built.
- **Severity:** Critical
- **Area:** Missing features
- **Location:** `apps/booth/app/page.tsx` lines 1 to 11, `apps/booth/app/layout.tsx` lines 1 to 18; `core/src/index.ts` lines 1 to 95 (types only; the header comment lines 1 to 5 says the scheduler, codec and lifecycle are Planned); `apps/usher/src/index.ts`, `worker/src/index.ts`, `infra/src/index.ts` (one exported constant each); `mcp/projectionist/src/index.ts` lines 1 to 9 (tool names only); `docs/TESTING.md` line 3.
- **Requirement or good practice:** 192 requirement ids in 18 areas (PRD 9, ING 8, SHT 7, TIT 11, SPC 7, DRF 14, CRT 6, SCH 18, REV 13, EXP 9, AUD 5, A11Y 12, SEC 16, CST 7, DEM 8, STU 19, USH 12, MCP 11). Tasks T-020 to T-026 and the module tasks PC-T01 to PC-T13, BS-T01 to BS-T15, UC-T01 to UC-T08, PM-T01 to PM-T08 (44 tasks).
- **What exists or is missing:** All 44 module tasks are Not started. The Booth page holds a heading and a paragraph that says the studio is Planned. The 290 passing tests are repository gate tests in `scripts/` (style, links, specs, tokens, hooks, agents), not product tests. Only 1 of the 7 routes in `ui.md` section 4 exists (`/`). There is no scheduler, WebVTT codec, lifecycle function, ffmpeg wrapper, drafter, repository, API route, upload, review screen or export.
- **Demo impact:** Every row of `docs/DEMO-SCRIPT.md` lines 16 to 24 needs a screen that does not exist. A judge who opens the app today reads one sentence. The demo is entirely future work, with about three weeks left before the submission date.
- **Recommended fix:** Define the smallest vertical slice that proves the claim and build it first: lifecycle, scheduler and WebVTT codec in `core/`, then a read-only Studio route fed by a stored bundle (cue list, review gate with approve, reject, edit and extend, timeline text equivalent, export), then Listen mode. Push upload, the worker, live Bedrock calls, the audio mix, the audit view polish and the command palette behind that slice and label them Planned in the README. Record the ordering in tasks.md so the cut is deliberate rather than forced.

### GAP-003: The demo data path is empty and the film print rights are unresolved

- **Status:** Owner decision needed. Print rights are recorded as an open owner decision with no rights claim (944321f). No cleared clip or real pipeline run exists.
- **Severity:** Critical
- **Area:** Demo risk
- **Location:** `published/README.md` (the only file; `README.md` line 70 says Empty); `docs/DEMO-SCRIPT.md` lines 5 to 10 (both clips Decision pending, T-026); `ghost-narrator-ui/ui.md` line 737 (print Not decided); `.kiro/specs/ghost-narrator/tasks.md` lines 185 to 192 (T-026); `.kiro/specs/booth-studio/tasks.md` lines 105 to 111 (BS-T13); `.kiro/specs/booth-studio/design.md` line 90 (bundle only after a real run); `docs/SUBMISSION-CHECKLIST.md` line 20.
- **Requirement or good practice:** REQ-ING-005 (catalog id), REQ-DEM-001 and REQ-DEM-002 (demo shows real pipeline output), REQ-DEM-007, REQ-CST-004 (judge path uses pre-processed clips); the video must not contain third-party copyrighted material without permission.
- **What exists or is missing:** No clip, no `published/CATALOG.json`, no provenance record and no pipeline run exist. The clip with real speech that the script needs for the speech guarantee (DEMO-SCRIPT line 10) has not been identified. `ui.md` line 737 relies on one Wikipedia statement for the public domain status of Nosferatu and itself warns that a print, restoration or score can carry separate rights. I did not verify that statement in this audit.
- **Demo impact:** `/demo` is the only surface a judge can use without signing in, and it cannot exist before a real run on a cleared clip. That run sits at the end of the chain T-018, T-020, T-021, T-026, BS-T13. A rights problem found late also removes the footage for the video.
- **Recommended fix:** Choose both clips this week. For each, record the source page, the exact print or restoration, the rights statement, whether the score is separate, the retrieval date and who checked it, before any code depends on it. Prefer a short clip (60 to 90 seconds) with a verifiable public domain or CC0 statement for the speech case. Add a rights check as an acceptance item of T-026 and keep the demo route out of the video script until the first real run exists.

### GAP-004: Nothing owns the analysis run: no orchestrator, no progress writer, two conflicting diagrams

- **Status:** Fixed. Fixed in spec: one analysis orchestration owned by the Worker (fc09876). Longest clip and web host limit stay unmeasured.
- **Severity:** High
- **Area:** API mismatch
- **Location:** `.kiro/specs/ghost-narrator/design.md` lines 27 to 36 (Worker feeds Bedrock) against lines 322 to 340 (sequence 10.1: Booth calls Bedrock once per shot in a loop); `.kiro/specs/booth-studio/design.md` lines 24 to 30 (one analyze route); `ghost-narrator-ui/ui.md` lines 480 to 482 (polling every 2 seconds); `core/src/index.ts` line 75; `docs/RUNBOOK.md` lines 5 to 14, 33 to 43; `.env.example`.
- **Requirement or good practice:** REQ-STU-006 (per-stage state and errors), REQ-DRF-006 and REQ-DRF-013 (retry, continue with other shots), `.kiro/steering/aws.md` line 17 (Lambda container worker, 15 minute limit).
- **What exists or is missing:** The component table and the first diagram say the worker runs ffmpeg and sends frames to Bedrock. The sequence diagram has the Booth route draft each shot itself. No queue, state machine, job table or step chain is described. `ProjectState` has five coarse values and no per-stage state, error code or cancel flag. `.env.example` has no worker function name. The serverless duration limits of the web host are not stated or labeled Verified or Assumption anywhere.
- **Demo impact:** The live upload to drafts segment (DEMO-SCRIPT lines 17 to 18) and the stage list screen S04 depend on this. A request that loops over every shot would be at risk on a longer clip, and nothing says what happens if the tab closes mid-run.
- **Recommended fix:** Write one analysis sequence that names the executor of each stage, where stage state and error code are stored, how a failed shot is recorded without stopping the run, and how a run is retried or cancelled. Choose between a single worker invocation that writes progress to the repository and a stepwise chain, and state the longest clip that fits the time limits, measured at the gate. Add the stage record to the data contracts and the missing names to `.env.example`. Record the web host's function time limit in `docs/COST.md` as Verified with a source or as Assumption.

### GAP-005: The approval gate is not enforceable: no identity or authorization model exists

- **Status:** Partially fixed. Identity and authorization specified (cb046e7, 4fb79e1) and implemented in core and the worker handler (91c0907, b471b44). No HTTP route, session cookie or invite endpoint exists. Coarse invite level needs owner confirmation (ADR 0012).
- **Severity:** High
- **Area:** Role and permission
- **Location:** `.kiro/specs/booth-studio/design.md` lines 28 (transition route), 68 (status mapping lists only `E_AUTH_INVITE` as an auth error), 77 ("current visitor"); `core/src/index.ts` line 93 (`actor` is a free string); `.kiro/specs/projectionist-core/design.md` line 43 (actor passed as "human" or "system"); `docs/SECURITY-MODEL.md` lines 5 to 12, 18 to 29; `docs/adr/0007-human-approval-required.md` line 21; `.kiro/steering/security.md` (no authentication or authorization section).
- **Requirement or good practice:** REQ-REV-002 (only a human actor moves a cue into approved or extended), REQ-PRD-003, ADR 0007 (every approval is logged with the reviewer and time).
- **What exists or is missing:** The only access control in the specs is an invite code on generation endpoints (REQ-SEC-007). Nothing says how the server decides that a caller of the transition route is a describer rather than any HTTP client or the pipeline. "Reviewer" has no definition, so the audit actor cannot name a person.
- **Demo impact:** The product's central promise, that a person approved every line, rests on a client side claim. Anyone who can reach the public URL can post an approve action, and the audit log would store whatever actor string is sent. A security reviewer (T-031) will raise this first.
- **Recommended fix:** Add an identity section to the umbrella design: the actor classes (visitor, describer, system), how a describer session is established for the hackathon build, how the server derives the actor, and which class may call each route (transition, flag, settings and delete need a describer; read routes may allow a visitor; analyze needs the invite). Add requirements and tests for it, change the Decision record to hold a server-derived actor, add rows to `docs/SECURITY-MODEL.md`, and state in the README if the hackathon build has only a coarse invite level.

### GAP-006: No project ownership or visitor isolation: the project id is the only boundary

- **Status:** Partially fixed. Ownership rules specified (4fb79e1) and enforced in core and the worker handler (91c0907, b471b44). No HTTP route, session or unguessable id generator exists.
- **Severity:** High
- **Area:** Role and permission
- **Location:** `.kiro/specs/booth-studio/design.md` lines 77 and 79 (list "for the current visitor", delete), 86 (audio URL); `.kiro/specs/ghost-narrator/requirements.md` line 345 (REQ-SEC-010 says "project owner"); `core/src/index.ts` lines 77 to 84 (`Project` has no owner or session field); `docs/SECURITY-MODEL.md` lines 31 to 41 (no authorization threat listed).
- **Requirement or good practice:** REQ-SEC-010, REQ-SEC-006 (URLs scoped to one key); good practice: object-level authorization on every route that takes a project id.
- **What exists or is missing:** "Visitor" and "owner" are never defined. No route states how access to `[id]` is checked. List, read, audit read, audio URL, flag, export and delete all take a project id. Demo and private projects share the same list endpoint, and the id format is not specified.
- **Demo impact:** In a public judging window one visitor could list, read, export or delete another visitor's project, and could delete the demo project that the judge path depends on. The audit log holds user-typed text.
- **Recommended fix:** Define the visitor identity (a server-issued anonymous session), store an owner on every project, require an owner match on each `[id]` route, make published and demo projects read-only and undeletable, and use unguessable ids. Add the threat rows to `docs/SECURITY-MODEL.md` and ownership tests to BS-T03 and BS-T05.

### GAP-007: Model choice, AWS access and cost per minute are undecided or unmeasured

- **Status:** Open. No model choice, AWS access or cost data exists. This needs a real AWS and Bedrock run by the owner.
- **Severity:** High
- **Area:** Demo risk
- **Location:** `.kiro/specs/ghost-narrator/design.md` line 400 (D-007); `.kiro/specs/ghost-narrator/tasks.md` lines 66 to 73 (T-013); `docs/GATE.md` lines 21 to 22 (G5, G6); `docs/RUNBOOK.md` line 23; `.kiro/specs/ghost-narrator/design.md` section 12 (total spend is an Assumption).
- **Requirement or good practice:** REQ-DRF-003, REQ-CST-001, REQ-CST-002 (publish a measured figure only after measuring), REQ-CST-003.
- **What exists or is missing:** `BEDROCK_MODEL_ID` has no value anywhere (`.env.example` is names only). D-007 is Decision pending. No record shows that the maintainer's AWS account has model access. G2 (draft quality) has never been rated, and cost per minute is unmeasured.
- **Demo impact:** Without a model there is no draft quality, no cost per minute and no worker time estimate. A wrong choice discovered after the worker and drafter are built (Nov 16 to 24) would cost most of the remaining schedule.
- **Recommended fix:** Do T-013 before anything else. Run the G2 sample on two candidate models, rate the cues from saved files, and write D-007 with the counts and the per-minute cost beside it. Keep the model id out of source as REQ-DRF-003 requires.

### GAP-008: The schedule has no slack on the critical path

- **Status:** Open. Schedule slack is not changed by any fix. Tasks T-039 to T-042 were added (891bbbe) and make the load visible, not smaller.
- **Severity:** High
- **Area:** Demo risk
- **Location:** `.kiro/specs/ghost-narrator/tasks.md` lines 21 to 35 (schedule), 131 to 156, 223 to 239, 277 to 316 (dependency overview); `docs/SUBMISSION-CHECKLIST.md` line 3.
- **Requirement or good practice:** Submission closes 2026-12-04 2:00 PM PT; the plan targets 2026-12-03.
- **What exists or is missing:** Core is planned for Nov 14 to 20, the worker for Nov 16 to 24, the Booth (15 tasks) for Nov 20 to 29 and the published clips for Nov 22 to 27. BS-T13 needs T-026, which needs T-021, which ends Nov 24. The security review and the accessibility pass (T-031, T-032) need T-022 to finish and are planned for Nov 29 to Dec 1. Deploy is Dec 1 and needs explicit maintainer approval (line 228). One maintainer owns every task.
- **Demo impact:** A two day slip in core or the worker pushes demo mode, the accessibility pass and the deploy into the buffer day, and the video is recorded on Dec 2 from whatever exists. The cheapest cut to make late is the accessibility pass, which is the product's identity.
- **Recommended fix:** Replace date targets with the ranked slice list from the first finding, give each slice a latest start date, and add go or no-go checkpoints on Nov 24 and Nov 29. Deploy a shell by about Nov 20 so headers, OIDC access and the logged-out check are exercised early. Run accessibility checks inside each Booth task instead of as one final pass.

### GAP-009: The approve guard needs a measured duration, but the sequence measures after approval

- **Status:** Fixed. Fixed in spec (4fb79e1) and in code (9e06d79): the approve guard compares measuredHash with the current measurement. Booth measuring and calling Polly are not built.
- **Severity:** High
- **Area:** Spec contradiction
- **Location:** `.kiro/specs/ghost-narrator/design.md` line 177 (guard "duration measured"), line 179 (edit re-measures), lines 344 to 346 (sequence 10.2: transition, then Polly measure); `ghost-narrator-ui/ui.md` line 763; `.kiro/specs/projectionist-core/design.md` line 43 (transition takes no duration or hash).
- **Requirement or good practice:** REQ-SCH-001 (measured duration of record), REQ-DRF-005, REQ-REV-003, REQ-REV-004 (edit returns to draft and re-measures).
- **What exists or is missing:** The state table requires a measured duration to approve. The review sequence calls the pure transition first and measures second. After an edit the duration is stale until Polly answers, and the design does not say whether approve is blocked in that window or after `E_POLLY`. The cue has no field that ties a duration to the text and voice it was measured for.
- **Demo impact:** A describer who edits and presses A before the re-measure returns approves a cue with the previous text's duration. The scheduler trusts that number, so it can place a cue that does not fit its window, which breaks the one claim the product makes.
- **Recommended fix:** Specify the edit flow: saving marks the duration stale, measurement runs, and approve is unavailable, with a text reason, until a fresh measurement exists for the current text and voice. Store a hash of the measured text and voice on the cue so the guard can compare. Redraw sequence 10.2 and update the state table.

### GAP-010: The domain contracts lack data that screens and audit records require

- **Status:** Fixed. Fixed in spec (db24f89) and in core contracts (f61297d).
- **Severity:** High
- **Area:** API mismatch
- **Location:** `core/src/index.ts` lines 35 to 95; `.kiro/specs/ghost-narrator/design.md` lines 119 to 150 and section 3.1 (planned additions); `ghost-narrator-ui/ui.md` lines 128 to 171, 326, 450 to 470; `ghost-narrator-ui/STITCH_PROMPT.md` lines 323, 457 to 459.
- **Requirement or good practice:** REQ-AUD-001 (previous and new status), REQ-AUD-003 (model id, prompt version, image hashes), REQ-REV-006, REQ-STU-004, REQ-STU-012, REQ-DRF-002 (cast list), REQ-CRT-002.
- **What exists or is missing:** `Decision` has no from, to, reason, note, previous text or idempotency key. `DecisionAction` has no restore (planned) and no flag. `Cue` has no window, provenance, critic findings, source frame key or measured text hash. `Project` has no voice, rate, cast, frame rate, owner or stage state. `Schedule.unplaced` is a list of ids with no reason (planned). Section 3.1 plans only config, cue source, reasons, restore with from and to, error codes, the scheduler input and the sidecar.
- **Demo impact:** The review panel provenance line, the critic findings, the audit table diff, the settings dialog and the stage list all render fields no type carries. The first Booth UI task (BS-T08) would force ad hoc contract changes across core, the API and the UI in the week the schedule is tightest.
- **Recommended fix:** Add a table to the umbrella design that maps each screen field to a type, a field and an owner task. Extend section 3.1 with the missing items, then give each a PC task. Keep Decision append-only and compute the audit table views from it.

### GAP-011: The UI promises Undo and a reject reason that the lifecycle does not allow

- **Status:** Owner decision needed. Implemented the lowest-risk choice: no un-approve, no Undo on approve toasts, reject note stored (cb046e7, 9e06d79). ADR 0012 asks the owner to confirm.
- **Severity:** High
- **Area:** UI contradiction
- **Location:** `ghost-narrator-ui/STITCH_PROMPT.md` lines 301 (toast with Undo after A), 323 (reject reason dialog), 327 (A is approve or restore), 351 (approve-all toast restores to Draft); `ghost-narrator-ui/ui.md` lines 326, 752 to 770 (section 18); `.kiro/specs/ghost-narrator/design.md` section 5 (lines 175 to 185).
- **Requirement or good practice:** REQ-REV-003 (only the listed transitions), ui.md section 18 ("every other pair is illegal").
- **What exists or is missing:** Approved returns to Draft only through an edit of the text. No action un-approves a cue. The prompts for S05 and S07 show an Undo toast that moves approved cues back to Draft. ui.md line 326 gives Reject an Undo toast, but Restore returns a rejected cue to Draft, not to Approved or Extended, so the undo loses the prior state. S06 collects a reject reason that no Decision field stores.
- **Demo impact:** An accidental A press, the most likely mistake in a live demo, has no legal undo. Either the toast is false or someone adds a transition that REQ-REV-003 and properties P9 and P10 do not cover.
- **Recommended fix:** Decide now. Either add an explicit un-approve action (Approved or Extended to Draft, with its own audit action name) and update the state table, the properties and ui.md section 18, or remove Undo from approve toasts and rely on Edit. Reword toasts to say what Undo really does. Either store a reject reason on the decision or drop the reason dialog.

### GAP-012: The gap editor and the drag moment in the demo are undefined and have no keyboard path

- **Status:** Owner decision needed. UD-022 proposed and reorder handle wording fixed (c2998e4). The control is not built. Owner confirmation needed.
- **Severity:** High
- **Area:** Navigation and keyboard
- **Location:** `ghost-narrator-ui/ui.md` lines 147 (no drag handles) against 648 to 653 (handles and drag), 197 to 199 (gap editor, one paragraph), 552 to 554 (UD-017); `ghost-narrator-ui/DESIGN.md` section 2 (fit feedback while dragging); `docs/DEMO-SCRIPT.md` line 22.
- **Requirement or good practice:** REQ-SPC-005, REQ-SPC-006, REQ-DEM-003 (a judge changes a gap and sees placement change), REQ-A11Y-001 (keyboard for every action); WCAG 2.2 criterion 2.5.7 (dragging needs a single pointer alternative), used here as a diagnostic.
- **What exists or is missing:** The gap editor is described as a control to correct a speech span or add a gap, behind a banner. There are no fields, no keyboard operation, no validation messages and no mapping to the speech patch route. Drag is specified for cue blocks only and is a preview that restores on release. The demo script drags a gap. ui.md line 147 says there are no drag handles, while section 15.3 describes handles.
- **Demo impact:** The one interactive proof that the scheduler reacts (DEMO-SCRIPT line 22, REQ-DEM-003) has no specified control, so it cannot be built to a spec or rehearsed. Without a keyboard path the strongest demo moment also fails the product's own accessibility rule.
- **Recommended fix:** Specify the speech span editor as a form first control (start and end fields in timecode, add, remove, resize, arrow key nudges) with pointer drag as an optional enhancement. Define validation, the audit record, undo and the announced result. Change ui.md line 147 to say there are no reorder handles. Rewrite the demo step to use the real control.

### GAP-013: The competition category is undecided and its decision is scheduled too late

- **Status:** Owner decision needed. ADR 0011 records the options as Proposed, due 2026-11-20 (1ea1a62). No category is chosen.
- **Severity:** High
- **Area:** Demo risk
- **Location:** `docs/SUBMISSION-CHECKLIST.md` line 17; `README.md` ("Category: Decision pending (T-036)"); `.kiro/specs/ghost-narrator/tasks.md` lines 250 to 257 (T-036, target Dec 2).
- **Requirement or good practice:** SUBMISSION-CHECKLIST line 17: the form needs a category, and the Skeleton Crew option needs two separate app folders.
- **What exists or is missing:** No category is chosen. The repository layout is what decides the options, and the decision is attached to the README task on Dec 2.
- **Demo impact:** Category decides which artifacts must exist and what the video must show. Deciding on Dec 2 means building and recording without a target.
- **Recommended fix:** Move the decision to the gate review, record it as a decision id in the umbrella design with its reason, and re-read the category rules against the repository layout once.

### GAP-014: No recorded Kiro run exists, so the Kiro usage story is configuration only

- **Status:** Partially fixed. KIRO_USAGE states that no hook, agent or Crew run is recorded (439d9f0). Stays open until a real run is saved.
- **Severity:** High
- **Area:** Demo risk
- **Location:** `evidence/README.md` (status paragraph); `evidence/runs/` (14 files, all script runs); `KIRO_USAGE.md` lines 41, 62, 64, 124; `docs/AUDIT.md` AUD-067 (Open); `docs/DEMO-SCRIPT.md` line 24; `ghost-narrator-ui/ui.md` lines 556 to 560.
- **Requirement or good practice:** REQ-DEM-004 (usage write-up with evidence paths), honesty steering rule 1, task T-037.
- **What exists or is missing:** Ten hooks, six agents with JSON definitions, a Crew file, steering and five specs are committed. There is no hook log, agent output, Crew output or property test seed. KIRO_USAGE labels these Planned, which is honest.
- **Demo impact:** A Kiro hackathon is judged on how Kiro was used. Configuration without one recorded run reads as unused. The final segment of the demo script (property tests) cannot be shown, because the tests cannot exist before core does.
- **Recommended fix:** Treat recording as work with dates. Run each hook on a real edit inside Kiro and capture its log as HOW-TO-RECORD.md describes. Run the critic and timing agents on real cues once drafts exist. Keep the first fast-check failure with its seed. Replace "rolling" in T-037 with weekly checkpoints, and cut the 2:45 segment to what has been recorded.

### GAP-015: The demo script is not feasible as written

- **Status:** Partially fixed. DEMO-SCRIPT lists what exists today (488923d). The script is still unrecorded and parts are Planned.
- **Severity:** High
- **Area:** Demo risk
- **Location:** `docs/DEMO-SCRIPT.md` lines 3 to 24, 30 to 31, 34 to 41; `ghost-narrator-ui/ui.md` lines 283 to 295 (Listen mode); `docs/GATE.md` line 17 (G1 allows up to 5 minutes).
- **Requirement or good practice:** REQ-DEM-005 (public, under 3 minutes), REQ-DEM-008 (only existing behavior), REQ-CST-004 (judge path uses pre-processed clips).
- **What exists or is missing:** Nine segments in 2:55. Segment 0:15 to 0:30 shows an upload and drafting, but a real run takes minutes and the judge path uses pre-processed data. Segment 1:50 to 2:15 needs a second clip with speech that is not chosen. Listen mode, which ui.md calls the hero interaction, and the Extended pause, the labeled pause half of the claim, have no segment. The last segment shows property tests that do not exist. Line 30 limits statistics to `docs/COST.md` or the README, while the sourced facts live in `.kiro/steering/product.md` and requirements section 0.2.
- **Demo impact:** The video is the most judged artifact and is recorded on Dec 2 with one day of buffer. A script that needs live generation, two cleared clips and a screen reader pass will be cut under pressure into arbitrary content.
- **Recommended fix:** Rewrite the script around the demo path: open the pre-processed clip, review by keyboard, resolve one Unplaced cue, show an Extended pause, play Listen mode, export. Show upload and drafting as a sped up recording of a real run, labeled as such. Pick the speech clip first. Remove any segment that depends on a Planned item. Point line 30 at the actual list of sourced facts.

### GAP-016: Replacing a cue with a shorter version has no defined data behavior

- **Status:** Fixed. Fixed in spec (4fb79e1) and in code (9e06d79): replacesCueId and supersede() write two decisions.
- **Severity:** High
- **Area:** Undefined state
- **Location:** `ghost-narrator-ui/ui.md` lines 277 to 281 (Flow 4); `.kiro/specs/ghost-narrator/requirements.md` lines 199 (REQ-CRT-006), REQ-REV-008, REQ-REV-012; `.kiro/specs/ghost-narrator/design.md` line 239 (`arbCues` is one per shot); `core/src/index.ts` line 37 (`Cue.shotId`).
- **Requirement or good practice:** REQ-CRT-006 (a shorter version is a new draft), REQ-REV-012 (cue order follows shot order), REQ-SCH-004.
- **What exists or is missing:** A new Draft is created while the original approved cue stays Unplaced. Nothing says whether the new cue replaces the old one, whether two cues may share a shot, who retires the old cue (the system actor may not reject), or how the export block clears. The property generators assume one cue per shot.
- **Demo impact:** Resolving an Unplaced cue is the second act of the demo. The studio would show two rows for one shot, and export stays blocked until the human rejects the old row, which a judge will read as a bug.
- **Recommended fix:** Define supersession: a new Draft stores the id of the cue it replaces, and approving it retires the old cue in the same decision with an audit record. State whether the scheduler contract allows several cues per shot, and align the generators and the order rule with that choice.

### GAP-017: The scheduler is pure, yet its policy includes asking the critic

- **Status:** Fixed. Fixed (fc2f2a2): REQ-SCH-007 reworded and the scheduler stays pure.
- **Severity:** Medium
- **Area:** Spec contradiction
- **Location:** `.kiro/specs/ghost-narrator/requirements.md` lines 213 and 215 (REQ-SCH-006, REQ-SCH-007); `.kiro/specs/ghost-narrator/design.md` line 211; `.kiro/steering/timing.md` lines 27 to 32.
- **Requirement or good practice:** REQ-SCH-006 (pure, deterministic), property P5.
- **What exists or is missing:** REQ-SCH-007 says the scheduler SHALL apply a policy whose second step requests a shorter version from a model. A pure function cannot call a model. The design text for step 4 moves that step to the studio, but the requirement text still binds the scheduler.
- **Demo impact:** A reviewer who reads the requirement against P5 will find the spec cannot be satisfied as written, and a test author will not know which behavior to assert.
- **Recommended fix:** Reword REQ-SCH-007 so the scheduler only returns the reason and the options, and the studio performs steps 2 and 3 with a human. Keep the ordering in the studio and the timing steering.

### GAP-018: The dynamic program option can break property P4

- **Status:** Partially fixed. Risk and argument limit stated (fc2f2a2), decision D-009 added. Property P4 fails for the greedy scheduler: counterexample in evidence/pbt/2026-11-12-p4-greedy-counterexample.md, kept as an expected-fail test (3f267d1, 6b0e6ee). The dynamic program is not built. Owner decision pending.
- **Severity:** Medium
- **Area:** Spec contradiction
- **Location:** `.kiro/specs/projectionist-core/design.md` lines 72 to 73 (algorithm 2 maximizes the number of placed cues), line 94 (P4), line 75 (complexity target).
- **Requirement or good practice:** REQ-SCH-011 (enlarging a gap never turns a placed cue into an unplaced one), P4 stated as a subset of placed ids.
- **What exists or is missing:** The fallback algorithm maximizes the count of placed cues. A count-maximizing choice can swap which cues are placed when a gap grows, so the set of placed ids before is not always a subset of the set after. The fallback is chosen when P4 or P8 fail, yet it has no stated argument for satisfying P4.
- **Demo impact:** If greedy fails P4 the team moves to the fallback and may fail the same property in a different way, in the week before the gate review of core.
- **Recommended fix:** State the monotonicity argument for the fallback before building it, or restate P4 as a count property. Add a hand written example where a gap grows and the placed set changes, as a regression case.

### GAP-019: PC-T05 requires pause properties that PC-T06 builds later

- **Status:** Fixed. Fixed in spec (0662ce8): P6 moved to PC-T06.
- **Severity:** Medium
- **Area:** Task graph
- **Location:** `.kiro/specs/projectionist-core/tasks.md` lines 43 to 49 (PC-T05: P1 to P6 and P8), 51 to 57 (PC-T06: pause placement, P6, depends on PC-T05), 67 to 73 (PC-T08).
- **Requirement or good practice:** REQ-SCH-008, REQ-SCH-009, REQ-SCH-017; property P6.
- **What exists or is missing:** PC-T05 lists P6 (pause budget) and AC-SCH-1 to AC-SCH-4 as its acceptance, while pause placement is the next task and AC-SCH-5 sits there. P6 cannot pass in PC-T05.
- **Demo impact:** The task cannot be closed honestly, and the gate's check that every approved cue is placed or labeled (G4) needs pauses.
- **Recommended fix:** Move P6 to PC-T06, or fold pause placement into PC-T05. Update the dependency overview.

### GAP-020: Pipeline stage order differs across five documents, and the UI omits the measure stage

- **Status:** Fixed. Fixed (c5edbf0): one stage order, eight studio stages including Measure, in all five documents.
- **Severity:** Medium
- **Area:** Spec contradiction
- **Location:** `.kiro/specs/ghost-narrator/design.md` lines 64 to 76 (stages 1 to 10); `docs/ARCHITECTURE.md` lines 37 to 52 (OCR after drafting, then critic, then measure); `.kiro/specs/ghost-narrator/requirements.md` line 405 (REQ-STU-006: seven stages); `ghost-narrator-ui/ui.md` lines 103 to 115 (stage list).
- **Requirement or good practice:** REQ-STU-006; `ui.md` section 4 (the list never marks a stage Done until the worker reports it).
- **What exists or is missing:** Design puts title card OCR in stage 3, before drafting. ARCHITECTURE puts OCR of title cards after the vision draft. The UI lists seven stages without Measure, which design lists as stage 7 and which ARCHITECTURE places before review. REQ-STU-006 and ui.md agree with each other but not with ARCHITECTURE.
- **Demo impact:** The stage list screen and the worker would be built to different orders, and the measure step (a Polly call per cue, with its own failure code `E_POLLY`) has no visible stage or retry.
- **Recommended fix:** Pick one order, put it in design.md, and make ARCHITECTURE, REQ-STU-006 and ui.md section 4 follow it. Either add Measure to the studio stage list or state which listed stage includes it.

### GAP-021: Frame rate is never captured, yet the UI is frame based

- **Status:** Fixed. Fixed in spec (db24f89) and as contract fields (f61297d). No frame rate probe or settings UI exists.
- **Severity:** Medium
- **Area:** API mismatch
- **Location:** `.kiro/specs/ghost-narrator/requirements.md` line 87 (REQ-ING-002); `ghost-narrator-ui/ui.md` lines 143, 723, 740; `core/src/index.ts` lines 77 to 84.
- **Requirement or good practice:** REQ-ING-002 (record duration, container, codecs, frame size); ui.md timecodes `HH:MM:SS:FF` and frame stepping.
- **What exists or is missing:** ffprobe output is stored without frame rate, `Project` has no frame rate field, and no spec file contains the terms fps or frame rate. The only value is "24 frames per second for the sample" in ui.md line 740. Core times are integer milliseconds.
- **Demo impact:** Timecodes, one frame playhead steps and the Alt arrow nudge preview are defined in frames. For any clip that is not 24 fps (including variable rate sources) the displayed timecodes and the WebVTT times will disagree.
- **Recommended fix:** Add frame rate (and whether it is variable) to the ingest record and to `Project`. Define how the UI converts milliseconds to frames, and state what it does for variable frame rate input.

### GAP-022: The cast list that drafting needs has no entry point

- **Status:** Fixed. Fixed in spec (db24f89) and as contract fields (f61297d). No cast entry UI exists.
- **Severity:** Medium
- **Area:** Missing feature
- **Location:** `.kiro/specs/ghost-narrator/requirements.md` line 161 (REQ-DRF-002), REQ-DRF-009; `ghost-narrator-ui/ui.md` lines 205 to 211 (upload panel), 217 to 219 (settings), 736 (sample cast); `.kiro/specs/booth-studio/design.md` section 6.1; `core/src/index.ts` lines 77 to 84.
- **Requirement or good practice:** REQ-DRF-002 (the request includes the project cast list), description guidelines rule 3 (name a character only after the cast list or an earlier cue introduces them).
- **What exists or is missing:** The drafter takes a cast list, but no screen, endpoint or type lets a describer enter one. The sample cue text in ui.md names Hutter, Knock and Orlok.
- **Demo impact:** Without a cast list the drafter must describe people by visible traits only (REQ-DRF-009), so the sample cues shown on every screen do not match what the pipeline can produce.
- **Recommended fix:** Add a cast field to project creation and settings, to the Project type and to the project patch endpoint, or state that the first release has no cast and change the sample cues to match.

### GAP-023: Captions for the clip's own dialogue are not produced or required

- **Status:** Owner decision needed. Noted in published/README.md (944321f). Whether captions for the clip's own dialogue are required is not decided.
- **Severity:** Medium
- **Area:** Accessibility
- **Location:** `ghost-narrator-ui/ui.md` lines 189 to 191 (video player with captions track); `.kiro/specs/ghost-narrator/requirements.md` line 317 (REQ-A11Y-009); `.kiro/steering/accessibility.md` line 28; `published/README.md`.
- **Requirement or good practice:** REQ-A11Y-009 covers captions and a transcript of the descriptions only. Good practice (and the product's own audience): the studio must be usable by someone who is deaf as well as by someone who is blind.
- **What exists or is missing:** The pipeline detects speech spans but does not transcribe them, and no task requires a caption file for published clips. The player is specified with a captions track, with no source for it.
- **Demo impact:** The clip with speech in the demo has no captions, so the studio itself would fail a basic media check in front of an accessibility audience.
- **Recommended fix:** Require a caption file in the published clip acceptance (T-026) with its provenance, or state that dialogue captions are out of scope and say so on the About page. Add a test for the track.

### GAP-024: Listen mode letter shortcuts may collide with screen reader navigation keys, and this was not tested

- **Status:** Owner decision needed. Proposed as UD-023 to UD-033 (c2998e4). Not tested with a screen reader.
- **Severity:** Medium
- **Area:** Accessibility
- **Location:** `ghost-narrator-ui/ui.md` lines 283 to 295, 703 to 728 (section 16); `ghost-narrator-ui/STITCH_PROMPT.md` lines 380 to 381; `.kiro/steering/accessibility.md` line 24.
- **Requirement or good practice:** ui.md section 11 ("Listen mode works with a screen reader running and does not double speak"), REQ-A11Y-001.
- **What exists or is missing:** Listen mode binds J, K, L, M and F to playback and marking, plus Space. Several of these letters are single-key navigation commands in screen reader browse mode (for example links, lists and form fields) in common screen readers. The specs rely on "active only inside their regions" and a setting to turn them off. Nothing records a check with a screen reader, and `evidence/a11y/` does not exist. I did not test this either.
- **Demo impact:** The reviewer persona for this mode is a blind or low-vision user. If the keys are captured by the screen reader the primary controls do not work for them, and the demo claim about keyboard use by a blind reviewer cannot be made.
- **Recommended fix:** Make the Listen mode controls real buttons with accessible names that work without the letter keys, define the mode so that the screen reader's focus mode applies on the player region, and put a screen reader pass of Listen mode (with tool and version) in T-032 before the claim appears in copy. Keep the letters as optional accelerators.

### GAP-025: Cue audio URLs expire in minutes, but Listen mode plays for the whole clip

- **Status:** Owner decision needed. Proposed decision recorded (c2998e4). Not built; Studio has no Listen mode.
- **Severity:** Medium
- **Area:** Undefined state
- **Location:** `.kiro/specs/booth-studio/design.md` lines 76 to 86 (audio route, "Audio URLs expire after a few minutes"), lines 92 to 98 (playback); `ghost-narrator-ui/ui.md` line 294.
- **Requirement or good practice:** REQ-SEC-006 (short-lived URLs scoped to one key), REQ-STU-010 (each cue audio starts at its scheduled start).
- **What exists or is missing:** The design does not say when the client fetches the per-cue URLs, how far ahead it prefetches, how it refreshes an expired URL mid-session, or what the listener hears if a fetch fails. No state for audio load failure exists in ui.md.
- **Demo impact:** A session that is paused for a few minutes and resumed can silently skip a description, with no visible or audible sign. That is the worst failure for a listening tool.
- **Recommended fix:** Specify prefetch of the next few cues, refresh on expiry, a visible and announced error state for a cue whose audio is unavailable, and a policy of pausing playback rather than skipping a description.

### GAP-026: Extended pause playback is undecided, though Listen mode, export and the demo rely on it

- **Status:** Owner decision needed. Proposed decision recorded (c2998e4). Not built.
- **Severity:** Medium
- **Area:** Missing feature
- **Location:** `.kiro/specs/ghost-narrator/design.md` line 397 (D-004); `.kiro/specs/booth-studio/tasks.md` lines 81 to 87 (BS-T10), 89 to 95 (BS-T11); `ghost-narrator-ui/ui.md` line 457 (Decision pending).
- **Requirement or good practice:** REQ-EXP-005, REQ-STU-014 (pause the video for an Extended cue "as decided in D-004"), REQ-SCH-008.
- **What exists or is missing:** BS-T10 decides whether the pause behavior ships as a player snippet or only in the Booth. The sidecar format is not documented. Standard players do not pause for description, so a WebVTT file with an Extended cue plays wrongly outside the Booth.
- **Demo impact:** The labeled pause is half the honest claim. If the sidecar and fallback player are unclear, an exported file with an Extended cue misleads whoever downloads it.
- **Recommended fix:** Decide D-004 before BS-T09 completes, document the sidecar and the NOTE line format in the export page copy, and test a file with an Extended cue in a plain player to show the limit.

### GAP-027: Timeline blocks for short cues cannot meet the 24 pixel target rule

- **Status:** Owner decision needed. Proposed decision recorded (c2998e4). Not built.
- **Severity:** Medium
- **Area:** Accessibility
- **Location:** `ghost-narrator-ui/ui.md` lines 173 to 183 (timeline), section 8 (line 365 onward, "Targets 24px or larger at every size"); `.kiro/specs/booth-studio/design.md` lines 52 to 58; `.kiro/specs/ghost-narrator/design.md` lines 239 to 240 (cue durations up to 9000 ms, clip durations up to 300000 ms).
- **Requirement or good practice:** REQ-A11Y-002 (target at least 24 by 24 CSS pixels).
- **What exists or is missing:** On one time axis, a 1 second cue on a 180 second clip drawn 1280 pixels wide is about 7 pixels wide, and a 300 second clip is smaller still. The spec has no zoom or scroll for the timeline and no minimum block width. Blocks are focusable controls.
- **Demo impact:** The axe or manual target size check planned in BS-T14 will fail on the timeline in the hero screen, or the layout will be changed late.
- **Recommended fix:** Specify timeline zoom with a minimum block width, or make blocks non interactive and use the cue list as the only interactive path while keeping the timeline as a visual with the list as its text equivalent. Update the focus order accordingly.

### GAP-028: Failure, cancel and conflict states are missing from the screen specs

- **Status:** Owner decision needed. Proposed decision recorded (c2998e4), including three proposed error codes without assigned names. Not built.
- **Severity:** Medium
- **Area:** Undefined state
- **Location:** `ghost-narrator-ui/ui.md` lines 217 to 219 (settings dialog), 205 to 211 (upload), 246 to 265 (Flow 1), 341 to 343 (offline); `ghost-narrator-ui/STITCH_PROMPT.md` lines 241 (cancel analysis), 486 (offline); `.kiro/specs/booth-studio/design.md` line 49 (idempotency key only).
- **Requirement or good practice:** ui.md design philosophy 6 (loading, empty, error and partial states for every data view); REQ-SEC-006.
- **What exists or is missing:** Not specified: a settings save where re-measure fails for some cues (E_POLLY partial), an upload interrupted or whose presigned URL expires, cancelling or resuming an analysis, a browser closed mid-run, two tabs editing the same cue (no version or conditional write on cues), session expiry, an unavailable audio file, an empty audit log in ui.md itself (only the prompts show it), Listen mode with zero Approved cues, export with zero approved cues, and the focus target after leaving Listen mode.
- **Demo impact:** A live demo that hits any of these shows a blank or a frozen screen, and conflicting edits can overwrite a human decision.
- **Recommended fix:** Add a states table per screen to ui.md listing empty, loading, error, partial, offline and conflict, with the code, text and next action for each. Add a version field to the cue record and a conflict error for stale writes.

### GAP-029: Stitch prompts contradict ui.md on several interactions

- **Status:** Partially fixed. STITCH usage line fixed (59d34aa) and decision proposed (c2998e4). The prompt files are not rewritten.
- **Severity:** Medium
- **Area:** UI contradiction
- **Location:** `ghost-narrator-ui/STITCH_PROMPT.md` lines 194 (delete requires typing the project name, Rename action), 241 (Cancel analysis), 301 and 351 (toast 6 seconds), 323 (reject dialog), 350 (checkbox in the approve-all dialog), 380 ("Read the current cue aloud"), 486 (offline text); `ghost-narrator-ui/ui.md` lines 231, 292, 316, 326, 341 to 343, 544.
- **Requirement or good practice:** ui.md as the behavior source of truth (STITCH_PROMPT.md header lines 3 to 5).
- **What exists or is missing:** ui.md: Delete project names its contents with no typed confirmation; toasts last 8 seconds or more; Reject has no dialog; offline actions are disabled and offline support must not be claimed; Listen mode text announcement is a toggle named "Announce cues as text"; approve-all has no read checkbox. The prompts add typed delete, a 6 second toast, a reject dialog with reasons, a Rename action, a Cancel analysis action, a read checkbox, a read-aloud button, and an offline banner that says changes are saved on the device and sent later.
- **Demo impact:** Screens generated from these prompts would show behavior the spec forbids or has no owner for, and the offline text would be a false claim in the UI. `scripts/check-stitch-prompt.test.ts` guards hex values and the key map, not these behaviors.
- **Recommended fix:** Pick the winner for each item and edit the other document in the same commit. Extend the prompt test to cover toast duration and the offline wording.

### GAP-030: Settings scope and voice type differ from the requirements and the cost basis

- **Status:** Partially fixed. Decision proposed (c2998e4). The prompt files are not rewritten.
- **Severity:** Medium
- **Area:** UI contradiction
- **Location:** `ghost-narrator-ui/STITCH_PROMPT.md` lines 214 and 403 (voice "Matthew (Standard)"), 457 to 459 (tolerance, pause budgets, keyboard and motion tabs); `.kiro/specs/ghost-narrator/requirements.md` lines 279 (REQ-EXP-006 Neural), 417 (REQ-STU-012); `.kiro/steering/aws.md` line 15; `.kiro/specs/ghost-narrator/design.md` section 12.
- **Requirement or good practice:** REQ-STU-012 (voice and rate only), REQ-EXP-006 (Polly Neural), cost labels.
- **What exists or is missing:** The settings prompt adds placement tolerance, per pause budget, project budget, a reduce motion switch and a single key shortcut switch. REQ-STU-012 covers voice and rate, and the tolerance and budgets are scheduler config with no route in the settings endpoint. The prompts name Standard voices while the requirement and the cost table use Neural.
- **Demo impact:** The generated settings dialog needs endpoint and type changes nobody scheduled. A Standard voice in the video contradicts the audio mix requirement, and the Standard price is lower than Neural in the cost table, so numbers shown could be off.
- **Recommended fix:** Either add the extra settings to the requirements, the patch endpoint and the Project type, or remove them from the prompt. Use Neural voices in all samples.

### GAP-031: Square bracket keys mean different things in the Booth design and in ui.md

- **Status:** Partially fixed. Review keys A, R, Up and Down are built without brackets (6baa5b5) and the decision is proposed (c2998e4). Bracket keys, J, K, L, E, X are not built.
- **Severity:** Medium
- **Area:** Spec contradiction
- **Location:** `.kiro/specs/booth-studio/design.md` line 56 (`[` and `]` nudge the playhead by 100 ms); `ghost-narrator-ui/ui.md` lines 175, 715 (`[` and `]` jump to the previous or next shot); `ghost-narrator-ui/STITCH_PROMPT.md` line 110.
- **Requirement or good practice:** REQ-A11Y-001; `scripts/check-stitch-prompt.test.ts` compares the key map to ui.md only.
- **What exists or is missing:** The timeline design assigns `[` and `]` to a 100 millisecond playhead nudge. ui.md assigns Left and Right on the ruler to one frame and the brackets to shots. BS-T07 says to follow the design section.
- **Demo impact:** Implementers will follow the task text (BS-T07 acceptance), so the keys will differ from the screens and the keyboard map popover.
- **Recommended fix:** Make the design section 4 defer to ui.md section 16, and delete the 100 ms nudge or give it another key.

### GAP-032: The endpoint inventory is incomplete and ui.md claims it is complete

- **Status:** Open. Endpoint inventory is not completed. A decision was proposed in c2998e4; no owner task exists.
- **Severity:** Medium
- **Area:** API mismatch
- **Location:** `ghost-narrator-ui/ui.md` lines 450 to 474 (stitch table and the sentence "Every endpoint in this table is listed in booth-studio/design.md section 6.1"); `.kiro/specs/booth-studio/design.md` lines 24 to 30 (routes) and 73 to 82 (table); `.kiro/specs/booth-studio/tasks.md` lines 65 to 79.
- **Requirement or good practice:** Consistency of the API contract between UI spec and design.
- **What exists or is missing:** Section 6.1 lists eight endpoints. The ui.md table also relies on `GET /api/projects/[id]` (stage state and cues), the upload URL, analyze, transition, schedule (read and write) and export routes, none of which is in 6.1. The structure tree lists six routes (projects, upload URL, analyze, transition, schedule, export) and omits speech, audio, flag, audit and the project item route. No route has a request or response shape.
- **Demo impact:** Booth tasks will each invent shapes, and the client scheduler and the server scheduler cannot be shown to match (BS-T09 acceptance) without a shared schema.
- **Recommended fix:** Add the missing rows to section 6.1, add a request and response schema table (bounds included, as REQ-SEC-005 requires) and make ui.md point at it.

### GAP-033: Several designed UI features have no owner task

- **Status:** Open. No owner tasks were added for the designed UI features.
- **Severity:** Medium
- **Area:** Missing feature
- **Location:** `ghost-narrator-ui/ui.md` lines 540 to 542 (UD-014 command palette), 586 to 587 (P09 owner BS-T01, P10 owner BS-T02), 620 to 621 (actions A28, A29), 672 to 676 (proof counter), 345 to 347 (onboarding), 703 to 728 (keyboard map), action A33 (theme switch); `.kiro/specs/booth-studio/tasks.md` lines 9 to 23 (BS-T01 and BS-T02 file lists).
- **Requirement or good practice:** REQ-PRD-006 (unbuilt features carry an owner task id), ui.md header ("Implementation owners are the BS-T tasks").
- **What exists or is missing:** The command palette, keyboard map, theme switch, onboarding panel and proof counter have no task. Rename project and Cancel analysis appear only in the Stitch prompts, not in the ui.md action map. The not found page (P09) and error boundary (P10) name BS-T01 and BS-T02, whose file lists contain neither. UD-014 says the palette has no requirement.
- **Demo impact:** These are the features that make the studio feel like an editing suite. If they are not scheduled they either vanish or are added in the last days outside the test plan.
- **Recommended fix:** Give each an owner task, or mark it Not planned for the hackathon. Add the not found page and error boundary to BS-T01 and BS-T02 files and acceptance.

### GAP-034: The Booth shell has no skip link, landmarks, live region host, error pages or security headers

- **Status:** Partially fixed. Skip link, landmarks, one live region, not-found and error pages, and security headers built (0b1e75f). Untested in a browser or screen reader.
- **Severity:** Medium
- **Area:** Accessibility
- **Location:** `apps/booth/app/layout.tsx` lines 12 to 18; `apps/booth/app/page.tsx` lines 1 to 11; `apps/booth/next.config.ts` lines 1 to 5 (empty config object); `.kiro/specs/booth-studio/design.md` lines 13 to 42; `.kiro/specs/booth-studio/tasks.md` lines 9 to 23.
- **Requirement or good practice:** BS-T01 acceptance (skip link, landmarks, reduced motion rule), REQ-SEC-008 (headers in server configuration), `ui.md` section 4 (global shell), REQ-A11Y-007.
- **What exists or is missing:** The page is a `main` with a heading and a paragraph directly inside `body`: no header, nav or footer landmark, no skip link, no polite or assertive live region, no `not-found`, `error` or `loading` file, no code that applies a stored theme choice and no configured response headers. Language is set to English. Reduced motion is handled by the token file. BS-T01 and BS-T02 are Not started, so this is expected, and it means the shell has none of the accessibility structure its own steering requires.
- **Demo impact:** Any early deploy used for the logged-out check or a rehearsal would ship without the headers the security review (T-031) checks, and without the shell the accessibility checks (BS-T14) start from nothing.
- **Recommended fix:** Do BS-T01 and BS-T02 first and deploy that shell early. Add an automated check of the response headers and the landmark structure to the first Booth test.

### GAP-035: Steering requires Tailwind, shadcn and base-ui, but none is installed and the token import instructions disagree

- **Status:** Owner decision needed. ADR 0013 records the Tailwind, shadcn and base-ui question as Proposed and steering, DESIGN.md and tokens.css comment were reconciled (de4493d). Nothing is installed.
- **Severity:** Medium
- **Area:** Spec drift
- **Location:** `.kiro/steering/frontend.md` lines 10 to 15; `ghost-narrator-ui/DESIGN.md` section 11; `ghost-narrator-ui/tokens.css` lines 255 to 262 (comment before the `@theme` block); `apps/booth/README.md` lines 14, 27, 37; `apps/booth/app/globals.css` lines 1 to 8; `apps/booth/package.json` (dependencies: next, react, react-dom, three Fontsource packages); `docs/ARCHITECTURE.md` lines 80 to 82.
- **Requirement or good practice:** frontend steering (Tailwind v4 with `@theme` in the global stylesheet, shadcn with base-ui, no hex in components).
- **What exists or is missing:** The app has no Tailwind, shadcn or base-ui. DESIGN.md and the end of tokens.css tell the reader to import the source token file by a relative path outside the app folder, while the Booth README and ARCHITECTURE say the build root is the app folder so that import cannot work and a synced copy (without the `@theme` mapping) is used. The switch from the copy to the full mapping is a manual flag in a script.
- **Demo impact:** The first component task will either break the Vercel build with the documented import or fork the token flow. Utility class names the spec uses (`bg-surface-2`, `text-fg`) do not exist today.
- **Recommended fix:** Install Tailwind and base-ui in BS-T01, flip the sync flag in the same commit, and rewrite DESIGN.md section 11 and the tokens.css comment to describe the synced copy. Add a build step to CI that fails if utilities from the theme block are missing.

### GAP-036: Workflow and Dependabot files are on main, against the steering rule and against docs/AUDIT.md

- **Status:** Owner decision needed. Docs now say CI files are on main (d11e9f3, f418c1d), flagged for the owner. CI run result not verified.
- **Severity:** Medium
- **Area:** Spec drift
- **Location:** `.kiro/steering/git-workflow.md` line 28; `.github/workflows/ci.yml` and `.github/dependabot.yml` (both tracked on main per `git ls-files`); `docs/AUDIT.md` lines 3, 28; `git ls-remote --heads origin`.
- **Requirement or good practice:** git-workflow steering: `.github/workflows/**` and `.github/dependabot.yml` stay off main on the local branch `chore/ci-workflow`.
- **What exists or is missing:** Both files are tracked on main, and two Dependabot pull requests have been merged. AUDIT.md says CI fixes live on `chore/ci-workflow` (PR #1) and workflow files "stay off main by design". That branch is not among the remote heads (only `main` and one Dependabot branch) and is not a local branch. The five commit ids that AUDIT.md lists do resolve in the object store.
- **Demo impact:** A reader checking the steering rule, or the audit, against the repository finds both false. The status of CI is unclear to anyone trying to confirm a passing build.
- **Recommended fix:** Decide the rule: either update git-workflow.md and AUDIT.md to say CI is on main, or move the files. Correct the AUDIT.md text about the branch and PR.

### GAP-037: Counts in docs/AUDIT.md and README.md are out of date

- **Status:** Fixed. Fixed (f418c1d, d001899): counts carry dates.
- **Severity:** Medium
- **Area:** Spec drift
- **Location:** `docs/AUDIT.md` line 13 (246 tests in 11 files, links 97 files and 187 external links); `docs/audit-2026/00-confirmation-and-inventory.md` section 5 (290 tests in 12 files, 112 files, 189 external links); `README.md` lines 70 to 71 (`published/` Empty, `evidence/` Empty).
- **Requirement or good practice:** honesty steering (state what was measured); AUDIT.md claims its counts are from the run on 2026-11-12.
- **What exists or is missing:** The finding counts in AUDIT.md do match its table (68 rows: 6 High, 31 Medium, 31 Low, 5 Open, recomputed in this audit). The test and link counts in its method paragraph no longer match the current baseline. `evidence/` now holds 14 script run files, yet the README layout table says Empty.
- **Demo impact:** Small, but judges read the README table first, and a stale count is the easiest way to lose trust in the larger claims.
- **Recommended fix:** Update the counts and add the date the run was taken, or remove the counts and link to the evidence file that records them. Change the README row for `evidence/` to say script runs exist and Kiro runs do not.

### GAP-038: Measured scene filter numbers appear in three documents with no raw data

- **Status:** Partially fixed. Numbers labeled Assumption or unverified (a1f31e6). No measurement was re-run and no raw data was added.
- **Severity:** Medium
- **Area:** Honesty
- **Location:** `.kiro/specs/ghost-narrator/design.md` line 77; `.kiro/steering/timing.md` lines 19 to 23; `docs/ARCHITECTURE.md` lines 94 to 106; `evidence/` (no file holds the measurements).
- **Requirement or good practice:** Honesty steering rules 1 and 8 (no benchmark numbers without a run; state the clip and the setting).
- **What exists or is missing:** The numbers (163, 28, 17 and 12 cuts at four thresholds in a 120 second clip, black spans of 2.3 and 16.2 seconds, a 35 word card about 13 seconds) are attributed to the project brief and research. No clip name, command, log or date is stored. Only the clip being a Nosferatu test clip is stated.
- **Demo impact:** The defaults of the shot detector rest on them, and a judge who asks for the data finds none. The claim is the kind the honesty rules were written to prevent.
- **Recommended fix:** Re-run the four thresholds on a named clip and save the commands and outputs under `evidence/`, or label the numbers Assumption with their origin until that is done.

### GAP-039: Security steering requires controls that no requirement or screen covers

- **Status:** Partially fixed. Headers built (0b1e75f). The CSP keeps 'unsafe-inline' scripts until a nonce is added. Other controls have no requirement yet.
- **Severity:** Medium
- **Area:** Role and permission
- **Location:** `.kiro/steering/security.md` lines 25 (flag instruction-like cues for the reviewer), 50 to 51 (Permissions-Policy, rate limit write routes); `.kiro/specs/ghost-narrator/requirements.md` line 341 (REQ-SEC-008 lists four headers); `.kiro/specs/booth-studio/design.md` line 71; `ghost-narrator-ui/ui.md` section 5 (no flag UI for instruction-like cues).
- **Requirement or good practice:** security steering; spec check rule that requirements are the single source of ids.
- **What exists or is missing:** Rate limiting for write routes, the Permissions-Policy header and the reviewer flag for cue text that looks like an instruction appear only in steering. The cue review panel specification has no such flag, and REQ-SEC-007 limits only generation routes.
- **Demo impact:** The flag/transition/delete routes are unlimited, and the prompt injection defence the security review (T-031) will check has a UI half that does not exist.
- **Recommended fix:** Add requirements and Booth tasks for write route rate limits, the extra header and the instruction-like cue warning in the review panel, with an owner task each.

### GAP-040: The security model omits several threats and carries stale references

- **Status:** Partially fixed. Security headers and stale references addressed in part (0b1e75f). The CSP nonce gap remains.
- **Severity:** Medium
- **Area:** Role and permission
- **Location:** `docs/SECURITY-MODEL.md` lines 3 (REQ-SEC-001 to 010 and AUD-001 to 004), 31 to 41, 43 to 45; `.kiro/specs/ghost-narrator/requirements.md` REQ-SEC-011 to 016, REQ-AUD-005.
- **Requirement or good practice:** REQ-SEC-016 (document retention).
- **What exists or is missing:** The threat table lacks authorization between projects, XSS through cue text, abuse of the flag and transition routes, replay of presigned URLs, tampering with the demo bundle, and a malicious file name. Referenced ranges stop at SEC-010 and AUD-004, while requirements go to SEC-016 and AUD-005. Retention is Decision pending with owner T-033, yet REQ-SEC-016 requires it documented.
- **Demo impact:** The T-031 review starts from an incomplete model, and a judge reading the model sees pending retention on the delete screen copy (ui.md line 316) with no value to show.
- **Recommended fix:** Add the missing threats with mitigations and owner tasks, refresh the ranges, and decide retention before BS-T05.

### GAP-041: Usher treats aria-describedby as a documented alternative, which will hide real gaps

- **Status:** Fixed. Fixed (1725f94): apps/usher/src/alternative.ts with tests, data-usher-alt only. The Usher CLI was still a stub on 2026-11-12. Status note, added 2026-11-14 (DOC-75): `apps/usher/src/cli.ts` is now the `usher` bin in `apps/usher/package.json`, and the root `usher:lint` script runs it.
- **Severity:** Medium
- **Area:** Spec contradiction
- **Location:** `.kiro/specs/usher-cli/requirements.md` line 27 (AC-USH-4); `.kiro/specs/usher-cli/design.md` lines 23, 30 (note severity), 49 (`npx usher lint`); `.kiro/specs/usher-cli/tasks.md` lines 47 to 53 (UC-T06).
- **Requirement or good practice:** REQ-USH-001 (report videos with no description track and no documented alternative), REQ-USH-007.
- **What exists or is missing:** Any video whose `aria-describedby` points at any element in the same file is reported as a note and does not fail the run. That attribute is used for ordinary text, so a video with a generic hint passes. The hook is to call `npx usher lint`; the package name `usher` is not scoped, and outside this repository that name could resolve to an unrelated registry package. I did not check the registry.
- **Demo impact:** A CLI that exists to catch missing descriptions reports clean on common markup. The demo of Usher on this repo (UC-T08) will not find the false negative.
- **Recommended fix:** Narrow the alternative rule to an explicit marker (`data-usher-alt` naming a URL or element) and report aria-describedby as info. Publish and document a scoped package name and use it in the hook and Power.

### GAP-042: Hosting and abuse controls leave the free access promise to manual action

- **Status:** Partially fixed. Headers set in the shell (0b1e75f). Abuse and cost controls for the free access promise are not built.
- **Severity:** Medium
- **Area:** Demo risk
- **Location:** `docs/RUNBOOK.md` lines 20 to 31, 45 to 56, 58 to 65; `.kiro/specs/ghost-narrator/requirements.md` REQ-CST-005, REQ-CST-006, REQ-SEC-007; `.kiro/steering/frontend.md` line 28; `.env.example`.
- **Requirement or good practice:** REQ-CST-006 (online and free to judges until 2027-01-29), REQ-SEC-007, REQ-CST-001.
- **What exists or is missing:** Abuse control is one shared invite code and one daily cap value in the environment. How the cap is counted (global counter, store, time zone of the day) is not designed, and a budget alarm "does not stop spend" (RUNBOOK line 54). Vercel Hobby is non commercial only (frontend steering). Cost figures other than listed prices are Assumption, and cost per minute is unmeasured.
- **Demo impact:** A leaked invite code or a looping client can spend the credit before a person reads an email, while the judge path must stay up until 2027-01-29.
- **Recommended fix:** Design the counter (store, unit, reset) and a hard stop that disables generation when the cap is hit. Document a monitoring owner and a weekly check, and say what happens if credits run out (demo mode stays up).

### GAP-043: Submission deadlines and optional prizes are not tasks

- **Status:** Fixed. Fixed (891bbbe): tasks T-039 to T-042 added.
- **Severity:** Medium
- **Area:** Demo risk
- **Location:** `docs/SUBMISSION-CHECKLIST.md` lines 7 (credit request due 2026-12-01 12:00 PM PT), 41 to 45 (Crew repository, Social Blitz, Bonus Blog); `.kiro/specs/ghost-narrator/tasks.md` lines 223 to 275.
- **Requirement or good practice:** REQ-PRD-006 style ownership for planned work; the checklist's own dates.
- **What exists or is missing:** The Kiro credit request, the separate Crew repository, the social post and the blog post exist only as checklist boxes. None has a task id, date or owner in tasks.md, and the schedule has no row for them.
- **Demo impact:** The credit deadline falls on the day deploy and the security review are scheduled. A missed credit request or an unplanned post removes budget and prizes that cost little to win.
- **Recommended fix:** Add tasks with dates for each item the maintainer wants to keep and strike the rest from the checklist so it matches the plan.

### GAP-044: There is no supported browser matrix, and mobile is limited to a responsive layout

- **Status:** Owner decision needed. Browser list proposed as UD-031 (c2998e4). No browser was tested.
- **Severity:** Medium
- **Area:** Cross platform
- **Location:** `ghost-narrator-ui/ui.md` section 8 (lines 365 to 375); `ghost-narrator-ui/STITCH_PROMPT.md` S15 (line 572); `.kiro/specs/booth-studio/design.md` lines 92 to 98 (timeupdate and a look-ahead timer); `docs/audit-2026/00-confirmation-and-inventory.md` section 3.
- **Requirement or good practice:** REQ-A11Y-006 (reflow), REQ-STU-010 (audio starts at the scheduled start).
- **What exists or is missing:** No browser or device list exists. There is no mobile app and none is specified; the phone and tablet path is the responsive Booth (S15). Timed playback is driven by the media element's time updates, whose frequency differs by browser, and by a look-ahead timer, with no accuracy target. Audio start policies on phones and the need for a user gesture before audio plays are not covered for the in-page player.
- **Demo impact:** A judge on a phone or Safari may hear descriptions late or not at all, with nothing in the spec to say that is wrong.
- **Recommended fix:** List supported browsers and a minimum test device set in ui.md, set a start accuracy target for descriptions (the scheduler margin of 250 ms is a natural bound), and add the gesture requirement to Listen mode on mobile.

### GAP-045: The contrast gate omits pairs used on surfaces 3 and 4 and on dialogs

- **Status:** Fixed. Fixed (0cee0e1, d039ea2): the gate covers 68 pairs and all pass.
- **Severity:** Low
- **Area:** Accessibility
- **Location:** `ghost-narrator-ui/DESIGN.md` lines 32 to 33 (surface 3 for selected rows and inputs, surface 4 for dialogs) and 107 to 168 (the 58 recorded pairs).
- **Requirement or good practice:** REQ-A11Y-002 and the diagnostic contrast targets (text 4.5, boundaries 3).
- **What exists or is missing:** Meaning colors (success, danger, info, extended) are checked on surfaces 0 to 2 and their own backgrounds, not on surface 3 (selected row) or surface 4 (dialogs, palette). The strong border is not checked on surface 4 where inputs in dialogs sit. I computed these pairs by hand from the hex values in `tokens.css`: the lowest result is 4.75 for danger on surface 4 in the dark theme and 4.77 for danger on surface 3 in the light theme, the lowest border value is 3.09 on surface 4 in the dark theme. All pass. This is a coverage gap, not a failure, and it is not a measurement of a running page.
- **Demo impact:** None today. A later token change could break a selected-row chip without the gate noticing.
- **Recommended fix:** Add those pairs to the declared list so the script covers them.

### GAP-046: The Booth stylesheet uses global element selectors and loads only some font weights

- **Status:** Fixed. Fixed (0b1e75f): global element selectors replaced by scoped classes and Plex Sans 600 loaded. Tailwind is deferred (GAP-035).
- **Severity:** Low
- **Area:** Code quality
- **Location:** `apps/booth/app/globals.css` lines 20 to 22 (`main`), 24 to 30 (`h1`), 32 to 36 (`p` with a top border and padding); `apps/booth/app/layout.tsx` lines 2 to 4 (Plex Sans 400, Plex Mono 400, Newsreader 500); `ghost-narrator-ui/DESIGN.md` lines 172 to 180.
- **Requirement or good practice:** DESIGN.md section 4 (headings in Plex Sans 600, display serif at 400); frontend steering (no hardcoded structure in components).
- **What exists or is missing:** Every paragraph on any page gets a hairline above it, and every `h1` is set in the display serif at weight 500, which DESIGN.md reserves for the landing headline and empty states. Only regular weights of the sans and mono families are loaded, so headings set at 600 would be synthesized.
- **Demo impact:** Low on a one page shell, but the studio inherits these rules the moment it adds pages, and the heading hierarchy will look wrong.
- **Recommended fix:** Scope these rules to the landing page or replace them with component styles, and load the weights DESIGN.md specifies.

### GAP-047: In the token file the forced colors rule is overridden by the base focus rule

- **Status:** Fixed. Fixed (794a2ca) with a test in scripts/check-contrast.test.ts.
- **Severity:** Low
- **Area:** Accessibility
- **Location:** `ghost-narrator-ui/tokens.css` lines 243 to 248 (forced colors) before lines 250 to 254 (base `:focus-visible`); `ghost-narrator-ui/DESIGN.md` section 8.
- **Requirement or good practice:** DESIGN.md section 8 ("In forced colors mode the ring becomes the system Highlight color").
- **What exists or is missing:** Both rules have equal specificity and the base rule comes later, so by cascade order the base declaration wins. Browsers force outline color in forced colors mode, so the practical result may still be correct. This was not tested in a browser.
- **Demo impact:** None known. The document states behavior the stylesheet does not guarantee by its own order.
- **Recommended fix:** Move the forced colors block after the base rule, and add a forced colors check to the first Booth accessibility test.

### GAP-048: Stale wording and file names in the task and requirement documents

- **Status:** Fixed. Fixed (e37d95a).
- **Severity:** Low
- **Area:** Spec drift
- **Location:** `.kiro/specs/ghost-narrator/requirements.md` line 409 ("once that document exists"); `.kiro/specs/booth-studio/requirements.md` line 62; `.kiro/specs/booth-studio/design.md` line 5; `.kiro/specs/booth-studio/tasks.md` line 7; `.kiro/specs/ghost-narrator/tasks.md` lines 4, 21, 48 to 55, 70, 200, 227, 236, 254.
- **Requirement or good practice:** Consistency of status text with the repository.
- **What exists or is missing:** ui.md exists (version 0.2), yet four documents say it is Planned or "once it exists". tasks.md says "Today is 2026-11-11", gives no Done note to T-010, T-011, T-012 and T-019 whose outputs exist, so by its own line 4 they read as Not started, and names files that differ from the real ones (`docs/costs.md` against `docs/COST.md`, `docs/demo-script.md` against `docs/DEMO-SCRIPT.md`, and `docs/aws-setup.md`, `docs/deploy.md`, `docs/devpost.md` which do not exist).
- **Demo impact:** A reader trying to find the owner file of a task opens a missing path.
- **Recommended fix:** Update the status words, add Done notes with commit ids for finished tasks, and align file names in one pass with a link check.

### GAP-049: Visual rules differ between steering, ADR, DESIGN, ui.md and the prompts

- **Status:** Partially fixed. Steering wording aligned (aa832ba) and UD-033 recorded (c2998e4). ADR 0009 and the prompt pack are not edited.
- **Severity:** Low
- **Area:** UI contradiction
- **Location:** `.kiro/steering/frontend.md` line 26 (green only for Approved, red only for Rejected and errors); `docs/adr/0009-visual-identity.md` lines 18, 21; `ghost-narrator-ui/DESIGN.md` lines 13, 190; `ghost-narrator-ui/ui.md` lines 536 to 538; `ghost-narrator-ui/STITCH_PROMPT.md` lines 90, 258, 369, 567.
- **Requirement or good practice:** ADR 0009 and UD-013 (serif display only in landing headline and empty states; uppercase labels in three places; amber for action, focus and playhead).
- **What exists or is missing:** Steering limits green and red to approvals and errors, while DESIGN and the ADR also use them for Placed, fits and Unplaced. The prompts allow Newsreader for the About title and the Listen mode caption, and uppercase labels once per region, and add a selected row bar in amber, none of which the ADR or UD-013 allow.
- **Demo impact:** Generated screens will break the identity rules, and the AI-look audit will flag them as defects the prompts caused.
- **Recommended fix:** Choose one wording for each rule, record it in ui.md as a decision, and update the others together.

### GAP-050: Accessibility steering differs from the requirement on the timeline equivalent and playback

- **Status:** Fixed. Fixed (96be411).
- **Severity:** Low
- **Area:** Spec contradiction
- **Location:** `.kiro/steering/accessibility.md` lines 21, 33; `.kiro/specs/ghost-narrator/requirements.md` line 309 (REQ-A11Y-005); `docs/ACCESSIBILITY.md` line 21; `.kiro/specs/booth-studio/design.md` line 55.
- **Requirement or good practice:** REQ-A11Y-005 (ordered list), REQ-EXP-006 (rendered Polly audio).
- **What exists or is missing:** Steering says the text equivalent is a table of cues and that playback uses speech synthesis or mixed audio. The requirement, ACCESSIBILITY.md and the design say an ordered list and per-cue rendered Polly audio.
- **Demo impact:** Reviewers will test against different shapes, and browser speech synthesis is not what the design builds.
- **Recommended fix:** Align steering with the requirement and delete the speech synthesis wording.

### GAP-051: Usher command wording and configuration drift between surfaces

- **Status:** Fixed. Fixed (59d34aa): hook patterns narrowed, usage line fixed, S3_BUCKET removed from mcp.json.
- **Severity:** Low
- **Area:** Cross platform
- **Location:** `ghost-narrator-ui/STITCH_PROMPT.md` line 552 (usage line `usher <path> [--json]`); `.kiro/specs/usher-cli/design.md` line 39 (`usher lint [paths...]`); `.kiro/hooks/video-without-descriptions-lint.kiro.hook` lines 8 to 13 (fires on every Markdown edit); `.kiro/settings/mcp.json` line 15 (`S3_BUCKET` for a local tool).
- **Requirement or good practice:** Consistent command syntax across CLI, docs and design (ui.md section 10).
- **What exists or is missing:** The usage text in the S14 prompt omits the `lint` subcommand. The hook pattern includes all Markdown, so editing any document triggers a video lint. The local Projectionist entry lists an S3 bucket variable although its tools read local files and make no S3 call.
- **Demo impact:** Minor confusion for a user following the screenshot, plus noise from the hook in every documentation edit.
- **Recommended fix:** Fix the usage text, narrow the hook patterns to files that can contain video markup, and remove the unused variable name or explain it.

### GAP-052: Single key overload and key repeat rules are not defined for the review keys

- **Status:** Partially fixed. Review keys ignore repeat, modifiers and text fields, and can be switched off (6baa5b5). Decision proposed (c2998e4). Shift+A, E, X are not built. Owner confirmation needed.
- **Severity:** Low
- **Area:** Navigation and keyboard
- **Location:** `ghost-narrator-ui/ui.md` lines 703 to 728 (section 16), 752 to 770 (section 18); `ghost-narrator-ui/STITCH_PROMPT.md` line 327.
- **Requirement or good practice:** ui.md design philosophy 1 (the human decides, deliberately).
- **What exists or is missing:** `A` approves a Draft, reverts an Extended cue and restores a Rejected cue (section 18), while the key map lists only the first two. Nothing says what happens when the key is held down, or whether selection moves to the next cue after an action.
- **Demo impact:** A held key or a fast double press produces illegal transition errors, or approves the next cue the describer has not read.
- **Recommended fix:** Define a minimum interval and the rule that selection never advances on its own, and list the restore binding in the map.

### GAP-053: Cross references to ids and ranges are wrong in several documents

- **Status:** Fixed. Fixed (789ded4, a1f31e6).
- **Severity:** Low
- **Area:** Spec drift
- **Location:** `ghost-narrator-ui/ui.md` lines 85 ("AC-STU-1 to AC-STU-6"), 294 ("see D-007"); `docs/ARCHITECTURE.md` lines 62, 110 (D-004 to D-007, D-008 exists); `docs/TESTING.md` line 18 (PC-T01 to PC-T09); `ghost-narrator-ui/STITCH_PROMPT.md` line 25 (`necromancer-ui`).
- **Requirement or good practice:** Cross document consistency.
- **What exists or is missing:** The booth requirements define AC-STU-1 to AC-STU-9. D-007 is the Bedrock model decision, while the Listen mode decision is UD-007. The architecture note stops at D-007 and maps REV-001 to REV-009 although REV goes to 013. The property script is PC-T13, not PC-T01 to PC-T09. The Stitch export instructions point at a sibling `necromancer-ui` folder that is not in this repository.
- **Demo impact:** Small wrong turns for anyone following the links.
- **Recommended fix:** Correct each reference in one docs commit and rely on the link and spec checks afterwards.

### GAP-054: Time display rules are undefined

- **Status:** Owner decision needed. Proposed decision recorded (c2998e4). Not built.
- **Severity:** Low
- **Area:** Undefined state
- **Location:** `ghost-narrator-ui/ui.md` lines 171, 763 ("Approved by you at 14:32"); `core/src/index.ts` line 94 (`at` is a string).
- **Requirement or good practice:** ui.md section 7 copy rules; REQ-AUD-001 (timestamp).
- **What exists or is missing:** No rule says which time zone or format the panel and audit table use, or whether the stored value is UTC.
- **Demo impact:** Two judges in different zones see different times for the same decision in the audit log screenshot.
- **Recommended fix:** Store UTC, show local time with the zone name in the audit table, and say so in ui.md.

### GAP-055: Live region traffic is not budgeted

- **Status:** Owner decision needed. Proposed decision recorded (c2998e4). Not built.
- **Severity:** Low
- **Area:** Accessibility
- **Location:** `ghost-narrator-ui/ui.md` lines 193 to 195, 331 to 339, 480 to 482.
- **Requirement or good practice:** REQ-A11Y-007 (polite announcements without moving focus).
- **What exists or is missing:** Progress per stage, save, schedule result, cue moved, review progress and toasts can all announce within seconds of each other, plus the filter count line. No rule orders, merges or limits them.
- **Demo impact:** A screen reader user hears a queue of announcements while editing, which hides the one that matters (an error).
- **Recommended fix:** Define priorities and a merge rule (one summary line per action) and test them with a screen reader.

### GAP-056: External facts in copy were not re-verified here

- **Status:** Partially fixed. product.md notes that external facts were not re-verified (06521ca). The facts were not re-checked.
- **Severity:** Low
- **Area:** Honesty
- **Location:** `.kiro/steering/product.md` lines 35 to 43; `.kiro/specs/ghost-narrator/requirements.md` section 0.2; `ghost-narrator-ui/ui.md` line 737.
- **Requirement or good practice:** REQ-PRD-005 (each statistic or date is Verified with a source or an Assumption).
- **What exists or is missing:** The WHO figure, the ADA Title II dates, the European Accessibility Act date, the H96 status and the public domain status of the film are cited in repository text. Sources are recorded elsewhere in the repository. This audit did not fetch any external link and did not re-verify them.
- **Demo impact:** A wrong date in the landing copy would be a visible false claim.
- **Recommended fix:** Re-check each fact against its primary source before the README task and record the date next to it.

## 8. Limits of this register

- It reviews specifications and one placeholder page. It cannot judge behavior that does not exist.
- Severity reflects effect on a Kiroween demo and submission, not on a production launch.
- Fix text is advice for the maintainer. It does not change any file in the product.
- Findings cite files as they stood on this branch on 2026-11-12.

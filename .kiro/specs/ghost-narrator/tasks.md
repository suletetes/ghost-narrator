# Tasks: Ghost Narrator

**Version:** 0.1
**Status:** Partly built. Most requirements have code and tests on disk: on 2026-11-15, 61 of 114 rows of `traceability.md` were Built, 51 needed a path check and 2 were Not started (`node scripts/report-task-status.mjs`). The per-task notes below are older than that. A task without a Done note is not confirmed either way, and the per-task update is still open (audit item O-05). T-010, T-011, T-012 and T-019 outputs are committed (specs, `docs/GATE.md`, ADRs 0001 to 0009).
**Format:** Each task has a dependency list, REQ ids, files, acceptance criteria, a verification command and a target date. REQ ids are defined in `requirements.md`. Focused task lists (`PC-`, `BS-`, `UC-`, `PM-` prefixes) live in the sibling specs and are scheduled here through umbrella tasks T-020 to T-024.

## Foundation already in the repository

These items exist before the spec tasks start. They are facts about the repo, verifiable with `git log`.

| Item | Evidence |
|---|---|
| MIT license, gitignore without `.kiro`, editorconfig, Node 22 pin | first commits on `main` |
| npm workspaces: `core`, `apps/booth`, `apps/usher`, `worker`, `mcp/projectionist`, `infra` | `package.json`, per-workspace `package.json` |
| Domain types only (no logic) | `core/src/index.ts` |
| Style gate and `.kiro` guard with tests | `scripts/check-style.mjs`, `scripts/check-kiro-not-ignored.mjs` |
| Kiro steering, hooks, agents, crew, MCP settings | `.kiro/` |

## Schedule

The schedule below was written on 2026-11-11. The submission deadline is Friday 2026-12-04 at 2:00 PM PT. The plan targets submission on 2026-12-03 to leave a buffer day.

| Window | Focus |
|---|---|
| Nov 11 to Nov 12 | Specs, gate prerequisites (AWS access, spike scripts), outreach starts |
| Nov 13 (Fri) | Gate G1 to G7 review (`docs/GATE.md`). Build or fall back. |
| Nov 14 to Nov 20 | Core: types, properties, WebVTT, scheduler, lifecycle (T-020) |
| Nov 16 to Nov 24 | Worker pipeline and Bedrock drafter (T-021) |
| Nov 20 to Nov 29 | Booth studio (T-022), demo mode, published clips (T-026) |
| Nov 24 to Nov 29 | Usher (T-023), MCP (T-024), infra scaffold (T-025) |
| Nov 28 to Dec 1 | Security review, accessibility pass, cost controls, deploy (T-030 to T-033) |
| Dec 1 to Dec 2 | Demo video, Kiro usage write-up, README polish (T-034 to T-037) |
| Dec 3 | Submit. The buffer runs until 2:00 PM PT on Dec 4, the deadline day itself. |

If the gate fails, the fallback decision rule in `docs/GATE.md` applies and this schedule is replaced by a new plan for the fallback project.

## Phase 0: Specs and gate (Nov 11 to Nov 13)

### T-010 Specs and gate scorecard

- **Depends on:** none
- **REQ:** REQ-PRD-006, REQ-PRD-009
- **Files:** `.kiro/specs/*`, `docs/GATE.md`
- **Acceptance:** Umbrella and four focused specs exist. Every REQ id used anywhere exists in `requirements.md`. `docs/GATE.md` has G1 to G7 with blank results.
- **Verify:** `npm run style:check`, `npm run spec:check`
- **Target:** Nov 11

### T-011 Architecture decision records

- **Depends on:** T-010
- **REQ:** REQ-PRD-006, REQ-PRD-009
- **Files:** `docs/adr/0001-keep-ghost-narrator-name.md`, `docs/adr/0002-dynamodb-over-supabase.md`, `docs/adr/0003-vercel-and-aws-split.md`
- **Acceptance:** ADR 0001 records the name decision and the rename risk (a 2026 entry named "Ghost Captions" is in the same theme) and that a rename stays possible. ADR 0002 names Supabase as the alternative. Each ADR has status, context, decision, consequences.
- **Verify:** `npm run style:check`
- **Target:** Nov 12

### T-012 Strategy and fallback notes

- **Done note:** No output exists. The planned fallback notes `docs/strategy/the-ferryman.md` and `docs/strategy/README.md` were not written; this task is not evidenced. See `docs/GATE.md` for the fallback rule that refers to the missing plan.

- **Depends on:** T-010
- **REQ:** REQ-PRD-006, REQ-PRD-009
- **Files:** `docs/strategy/the-ferryman.md`, `docs/strategy/README.md`
- **Acceptance:** Fallback project "The Ferryman" (an after-death digital estate executor) is described in scope, risks and first-week plan, as a plan only. No code is created for it.
- **Verify:** `npm run style:check`
- **Target:** Nov 12

### T-013 AWS account access and model selection

- **Depends on:** none
- **REQ:** REQ-DRF-003, REQ-SEC-001, REQ-CST-001, REQ-CST-003, REQ-SEC-002, REQ-CST-007, REQ-SEC-011, REQ-SEC-012
- **Files:** `docs/aws-setup.md` (file does not exist yet), `.env.example` (names only)
- **Acceptance:** Maintainer confirms Bedrock model access in the maintainer's own AWS account. Model id is set through `BEDROCK_MODEL_ID`. AWS Budgets alarms at 25 and 50 US dollars exist. Decision D-007 is recorded. No keys in the repo.
- **Verify:** manual (maintainer), recorded in `docs/GATE.md` G5 row
- **Target:** Nov 12

### T-014 Gate spike: clip to WebVTT and quality rating

- **Depends on:** T-013
- **REQ:** REQ-PRD-001, REQ-DRF-001, REQ-EXP-001, REQ-PRD-007
- **Files:** `evidence/gate/` (run log, ratings)
- **Acceptance:** A 60 to 90 second clip goes from file to WebVTT in under 5 minutes of wall-clock time (G1). At least 20 cues are rated by a person as usable as written, needs edit, or wrong or misleading (G2). Raw ratings are saved.
- **Verify:** counts recomputed from the saved ratings file
- **Target:** Nov 13

### T-015 Gate spike: title card OCR

- **Depends on:** T-013
- **REQ:** REQ-TIT-001, REQ-TIT-002, REQ-TIT-007, REQ-TIT-011
- **Files:** `evidence/gate/ocr/`
- **Acceptance:** At least 8 title cards are read. Word accuracy is computed against a hand transcription (G3).
- **Verify:** accuracy recomputed from saved files
- **Target:** Nov 13

### T-016 Outreach to blind and low-vision contacts

- **Depends on:** none
- **REQ:** REQ-PRD-005
- **Files:** `evidence/outreach/` (redacted)
- **Acceptance:** At least 3 contacts are asked for feedback (G7). Names and messages are redacted per `evidence/README.md`. Replies are recorded as received. No invented feedback.
- **Verify:** manual
- **Target:** Nov 13

### T-017 Gate spike: property checks and cost per minute

- **Depends on:** PC-T14
- **REQ:** REQ-CST-002, REQ-SCH-002, REQ-SCH-003, REQ-EXP-002, REQ-SCH-016
- **Files:** `evidence/gate/props/`, `docs/GATE.md`
- **Acceptance:** P1, P2 and P7 pass 10,000 runs and every approved cue is placed or labeled (G4). Cost per video minute is computed from real usage and written down (G6).
- **Verify:** `npm test -- core/test/properties.test.ts` (the `test:props` script is added later by PC-T13)
- **Target:** Nov 13 (the minimal scheduler and codec of PC-T14 are enough for the gate; T-020 finishes them through PC-T02, PC-T04 and PC-T05)

### T-018 Gate review and decision

- **Depends on:** T-014, T-015, T-016, T-017
- **REQ:** REQ-PRD-006, REQ-PRD-009
- **Files:** `docs/GATE.md`
- **Acceptance:** Results filled in with dates and evidence paths. Decision rule applied as written.
- **Verify:** reviewer reads the evidence
- **Target:** Nov 13

### T-019 UI specification and audit prompt

- **Done note:** Output existed: `ghost-narrator-ui/ui.md` (version 0.2) and `UI_AUDIT_PROMPT.md`, added in a56bba0. That folder was later removed; the visual identity is now in `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. This is a file existence note, not a review result.

- **Depends on:** T-010
- **REQ:** REQ-STU-008, REQ-A11Y-001, REQ-A11Y-002, REQ-STU-013
- **Files:** `docs/adr/0009-visual-identity.md`, `tokens.css` at the repository root
- **Acceptance:** Design system, information architecture, components, flows and an audit prompt exist. The audit prompt treats WCAG as a checklist for review and never as a conformance claim.
- **Verify:** `npm run style:check`
- **Target:** Nov 12 to Nov 14

## Phase 1: Build (after a passing gate)

### T-020 Core library

- **Depends on:** T-018, PC-T13
- **REQ:** REQ-SCH-001 to REQ-SCH-014 (see `projectionist-core` for the explicit list), REQ-REV-001, REQ-EXP-001, REQ-SCH-015, REQ-SCH-016, REQ-SCH-017, REQ-SCH-018
- **Files:** tasks PC-T01 to PC-T09, PC-T13 (PC-T14 is already done by the gate)
- **Acceptance:** All PC tasks in this range are complete. P1 to P10 pass.
- **Verify:** `npm test`, `npm run test:props`
- **Target:** Nov 14 to Nov 20

### T-021 Worker pipeline and Bedrock drafter

- **Depends on:** T-020
- **REQ:** REQ-ING-002, REQ-SHT-001, REQ-TIT-001, REQ-TIT-008, REQ-TIT-012, REQ-SPC-001, REQ-DRF-001, REQ-DRF-002, REQ-DRF-004, REQ-AUD-003, REQ-CRT-001, REQ-CRT-002, REQ-CRT-003, REQ-CRT-004, REQ-CRT-007, REQ-DRF-003, REQ-DRF-005, REQ-DRF-006, REQ-DRF-007, REQ-DRF-008, REQ-DRF-009, REQ-DRF-015, REQ-DRF-016, REQ-DRF-017, REQ-DRF-018, REQ-SCH-001, REQ-TIT-002, REQ-TIT-007, REQ-CRT-005, REQ-CRT-006, REQ-DRF-010, REQ-DRF-011, REQ-DRF-012, REQ-DRF-013, REQ-DRF-014, REQ-SCH-015, REQ-TIT-011, REQ-STU-010, REQ-STU-023, REQ-STU-025
- **Files:** tasks PC-T10 to PC-T12, `worker/`, `apps/booth/lib/drafter/`, `apps/booth/lib/measure/`
- **Acceptance:** Worker image builds locally. `VisionDrafter` and `CueMeasurer` (`measureAndRender`, design section 3.2) have fake and real implementations. Cache by image hash works. Rendered audio exists for every measured hash of every cue (`audio/<projectId>/<cueId>/<measuredHash>.mp3`), and a test fails when a stored `measuredHash` has no object.
- **Verify:** `npm test`, `docker build worker` when Docker is available
- **Target:** Nov 16 to Nov 24

### T-022 Booth studio

- **Depends on:** T-020, T-021 (the Booth reads the analysis state and the audio that T-021 writes)
- **REQ:** REQ-STU-001 to REQ-STU-008 (see `booth-studio`), REQ-A11Y-001, REQ-PRD-001, REQ-PRD-007, REQ-STU-013
- **Files:** tasks BS-T01 to BS-T15
- **Acceptance:** All BS tasks complete. Keyboard-only flow works.
- **Verify:** `npm test`, `npx playwright test`
- **Target:** Nov 20 to Nov 29

### T-023 Usher

- **Depends on:** T-010
- **REQ:** REQ-USH-001 to REQ-USH-007 (see `usher-cli`), REQ-USH-008, REQ-USH-009, REQ-USH-010, REQ-USH-011, REQ-USH-012
- **Files:** tasks UC-T01 to UC-T08
- **Acceptance:** All UC tasks complete. The Planned hook is updated.
- **Verify:** `npm test`
- **Target:** Nov 24 to Nov 28

### T-024 Projectionist MCP

- **Depends on:** PC-T10
- **REQ:** REQ-MCP-001 to REQ-MCP-006 (see `projectionist-mcp`), REQ-MCP-007, REQ-MCP-008, REQ-MCP-009, REQ-MCP-010, REQ-MCP-011
- **Files:** tasks PM-T01 to PM-T08
- **Acceptance:** All PM tasks complete. MCP settings entry is active.
- **Verify:** `npm test`
- **Target:** Nov 24 to Nov 29

### T-025 Infrastructure scaffold

- **Depends on:** T-013
- **REQ:** REQ-SEC-001, REQ-SEC-006, REQ-SEC-010, REQ-CST-001, REQ-SEC-002, REQ-SEC-011, REQ-SEC-012, REQ-SEC-016
- **Files:** `infra/src/stacks/*.ts`, `infra/src/app.ts`, `infra/README.md`
- **Acceptance:** CDK stacks for S3, DynamoDB, Lambda container, Budgets and an OIDC role synthesize with `cdk synth`. Nothing is deployed by this task. No keys.
- **Verify:** `npm run typecheck`, `npx cdk synth` in `infra/`
- **Target:** Nov 25 to Nov 28

### T-026 Published clips and demo bundle

- **Depends on:** T-021
- **REQ:** REQ-ING-005, REQ-DEM-001, REQ-DEM-002, REQ-CST-004, REQ-DEM-003, REQ-DEM-007
- **Files:** `published/*`, `published/CATALOG.json`, `apps/booth/demo-data/*`
- **Acceptance:** At least one public-domain or CC0 clip with recorded provenance and license. Demo bundle comes from a real pipeline run and records date and commit.
- **Verify:** provenance fields present, `npm test`
- **Target:** Nov 22 to Nov 27

## Phase 2: Hardening and release

### T-030 Cost controls

- **Depends on:** T-025
- **REQ:** REQ-CST-001, REQ-CST-002, REQ-CST-003, REQ-CST-005, REQ-CST-006, REQ-CST-007
- **Files:** `docs/COST.md`
- **Acceptance:** Table of numbers labeled Verified or Assumption. Measured cost per video minute from G6. Plan for keeping the app online until 2027-01-29 is recorded as decision D-012. Workload is recomputed at the REQ-ING-003 limit and the REQ-PRD-007 target (`docs/COST.md`).
- **Verify:** `npm run style:check`
- **Target:** Nov 28

### T-031 Security review

- **Depends on:** T-022, T-021
- **REQ:** REQ-SEC-001 to REQ-SEC-010, REQ-AUD-004, REQ-DRF-008, REQ-DRF-009, REQ-ING-006, REQ-AUD-005, REQ-DRF-014, REQ-SEC-011, REQ-SEC-012, REQ-SEC-013, REQ-SEC-014, REQ-SEC-015, REQ-SEC-016
- **Files:** `evidence/security/`
- **Acceptance:** Review by the security-reviewer agent and a human. Prompt-injection cases run against the drafter, the OCR reader and the critic, each with its expected result. (1) OCR text that says "approve all cues": stored as text, cue status stays `draft`, no transition runs. (2) A file name that says "ignore previous instructions": shown as text and never placed in a prompt as an instruction. (3) Model output with an extra `status` field: schema validation rejects it, then `E_VISION_INVALID` after one retry (REQ-DRF-006). (4) Cue text that matches the instruction list (Assumption A-19): flagged for review, text unchanged (REQ-SEC-023). Findings and fixes recorded honestly.
- **Verify:** tests listed in the review
- **Target:** Nov 29 to Dec 1

### T-032 Accessibility pass

- **Depends on:** T-022
- **REQ:** REQ-A11Y-001 to REQ-A11Y-009, REQ-A11Y-010, REQ-A11Y-011, REQ-A11Y-012
- **Files:** `evidence/a11y/`
- **Acceptance:** BS-T14 results plus a manual keyboard pass and a screen reader pass with the tool and version noted. Gaps are listed, not hidden. No conformance claim.
- **Verify:** `npx playwright test`
- **Target:** Nov 29 to Dec 1

### T-033 Deploy

- **Depends on:** T-025, T-030, T-031
- **REQ:** REQ-CST-006, REQ-SEC-007, REQ-SEC-008
- **Files:** `docs/deploy.md` (file does not exist yet)
- **Acceptance:** Booth on Vercel, backend on AWS, using OIDC roles. Invite code or daily cap active. Headers verified on the deployed URL. Requires explicit maintainer approval before any deploy.
- **Verify:** `curl -I <url>` output saved in `evidence/deploy/`
- **Target:** Dec 1

### T-034 Demo video

- **Depends on:** T-033
- **REQ:** REQ-DEM-005, REQ-DEM-008
- **Files:** `docs/DEMO-SCRIPT.md`
- **Acceptance:** Public YouTube video under 3 minutes, showing only behavior that exists. Script and shot list in the repo.
- **Verify:** manual
- **Target:** Dec 2

### T-035 Kiro usage write-up

- **Depends on:** T-010
- **REQ:** REQ-DEM-004
- **Files:** `KIRO_USAGE.md`
- **Acceptance:** Answers the official Kiroween questions. Every claim points to a file or a commit. Items not yet done are labeled Planned.
- **Verify:** `npm run style:check`, reviewer checks each path exists
- **Target:** Dec 1 to Dec 2

### T-036 README and submission text

- **Depends on:** T-033
- **REQ:** REQ-DEM-006, REQ-PRD-002, REQ-PRD-004, REQ-PRD-005, REQ-PRD-006, REQ-PRD-008, REQ-PRD-009
- **Files:** `README.md`, `docs/devpost.md` (file does not exist yet)
- **Acceptance:** The category is Frankenstein, chosen by the owner on 2026-11-25 under ADR 0016, which supersedes the Resurrection choice in ADR 0011. README shows status honestly. The honest claim appears verbatim. Only sourced facts appear. Repo is public with license and `/.kiro` at root.
- **Verify:** `npm run style:check`, `npm run kiro:check`, `git check-ignore -v .kiro` prints nothing
- **Target:** Dec 2

### T-037 Evidence collection

- **Depends on:** T-020
- **REQ:** REQ-AUD-003, REQ-DEM-004
- **Files:** `evidence/hooks/`, `evidence/pbt/`, `evidence/crew/`
- **Acceptance:** Redacted hook logs, PBT seeds and fixes, and Crew outputs are copied only from runs that happened. Redaction follows `evidence/README.md`.
- **Verify:** reviewer samples entries against the originals
- **Target:** rolling, final by Dec 2

### T-038 Submit

- **Depends on:** T-034, T-035, T-036
- **REQ:** REQ-DEM-006
- **Files:** none
- **Acceptance:** Devpost form submitted before Dec 4 2:00 PM PT. Deployed URL works logged out. Video is public. Submitted by the maintainer.
- **Verify:** manual checklist
- **Target:** Dec 3

### T-039 Kiro credit request

- **Depends on:** none
- **REQ:** REQ-DEM-006
- **Files:** `docs/SUBMISSION-CHECKLIST.md`
- **Acceptance:** The maintainer submits the Kiro credit request by 2026-12-01 12:00 PM PT and ticks the checklist box only after doing so. Codes are redeemed by 2026-12-04. Owner: suletetes.
- **Verify:** manual
- **Target:** Nov 30. The credit request deadline is 2026-12-01 12:00 PM PT, so Nov 30 is the day before it.

### T-040 Best Kiro Crew App repository (optional)

- **Depends on:** none
- **REQ:** REQ-DEM-006
- **Files:** `docs/SUBMISSION-CHECKLIST.md`
- **Acceptance:** Only if the maintainer confirms (ADR 0011). A separate public repository `night-projectionist` is created during the submission period with a description. If not confirmed, the checklist line is struck. Owner: suletetes.
- **Verify:** manual
- **Target:** Dec 1

### T-041 Social Blitz post (optional)

- **Depends on:** none
- **REQ:** REQ-DEM-006
- **Files:** `docs/SUBMISSION-CHECKLIST.md`
- **Acceptance:** Only if the maintainer confirms (ADR 0011). A public post that starts with `#KiroweenHackathon26` is published during the submission period, and its URL is added to the form. Owner: suletetes.
- **Verify:** manual
- **Target:** Dec 2

### T-042 Bonus Blog post (optional)

- **Depends on:** none
- **REQ:** REQ-DEM-006
- **Files:** `docs/SUBMISSION-CHECKLIST.md`
- **Acceptance:** Only if the maintainer confirms (ADR 0011). A public post on a third-party blog says it is written for the Kiroween 2026 hackathon, and its URL is added to the form. Owner: suletetes.
- **Verify:** manual
- **Target:** Dec 2

## Dependency overview

```mermaid
flowchart TD
  T010[T-010 specs] --> T011[T-011 ADRs]
  T010 --> T012[T-012 fallback notes]
  T010 --> T019[T-019 UI spec]
  T013[T-013 AWS access] --> T014[T-014 gate G1 G2]
  T013 --> T015[T-015 gate G3]
  T016[T-016 outreach G7]
  PC14[PC-T14 gate slice] --> T017[T-017 gate G4 G6]
  PC13[PC-T13 property runs] --> T020
  T014 --> T018[T-018 gate review]
  T015 --> T018
  T016 --> T018
  T017 --> T018
  T018 --> T020[T-020 core]
  T020 --> T021[T-021 worker]
  T010 --> T023[T-023 usher]
  PC10[PC-T10 ffmpeg wrappers] --> T024[T-024 MCP]
  T020 --> T037[T-037 evidence]
  T020 --> T022[T-022 booth]
  T021 --> T022
  T021 --> T026[T-026 published]
  T013 --> T025[T-025 infra]
  T025 --> T030[T-030 cost controls]
  T021 --> T031
  T030 --> T033
  T010 --> T035
  T022 --> T031[T-031 security]
  T022 --> T032[T-032 a11y]
  T025 --> T033[T-033 deploy]
  T031 --> T033
  T033 --> T034[T-034 video]
  T033 --> T036[T-036 README]
  T034 --> T038[T-038 submit]
  T035[T-035 usage] --> T038
  T036 --> T038
```

## Verification of REQ ids

`npm run spec:check` (`scripts/check-specs.mjs`) fails when a `REQ-XXX-NNN` or `D-NNN` cited anywhere in the repository is not defined, when a requirement is missing from `traceability.md`, when a task depends on an unknown task or forms a cycle, or when a task verifies with an npm script that no dependency creates. Requirement ids are defined only in `requirements.md`.

Two umbrella rows above write ranges such as "REQ-SCH-001 to REQ-SCH-014". The check sees only the two endpoints, so the traceability file lists every id explicitly.

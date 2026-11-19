# Audit 2026, part 05: remediation plan

Status: plan written on 2026-11-12. A partial fix pass has since been carried out on this branch; section 2a records the status of each item. The plan text in sections 1 to 9 is unchanged. Every item is advice for the maintainer (owner role: suletetes). Finding ids come from [`02-findings.md`](02-findings.md). Dates come from [`docs/GATE.md`](../GATE.md) and [`docs/SUBMISSION-CHECKLIST.md`](../SUBMISSION-CHECKLIST.md). The plan is dated 2026-11-12.

**Citation note on removed files:** Paths under `ghost-narrator-ui/` below point at the 2026-11-12 repository. That folder was later removed, so those paths are historical and not readable sources. The current source for visual identity is `docs/adr/0009-visual-identity.md` with the `--gn-*` tokens in `tokens.css` at the repository root. The current UI design spec is `docs/audit-2026/04-ui-design-spec.md` and parts `04a` to `04d`. `ghost-narrator-ui/STITCH_PROMPT.md` was a Stitch screen prompt pack and has no replacement in the repository; it was removed with the `stitch_ghostnarrator/` export folder.

## 1. Time frame and how the hours were set

| Fact | Value | Source |
|---|---|---|
| Gate date | 2026-11-13 | `docs/GATE.md` |
| Kiro credit request deadline | 2026-12-01 12:00 PM PT | `docs/SUBMISSION-CHECKLIST.md` |
| Planned submission day | 2026-12-03 | `docs/SUBMISSION-CHECKLIST.md` |
| Hard deadline | 2026-12-04 2:00 PM PT | `docs/SUBMISSION-CHECKLIST.md` |
| Gate packet time boxes | 23 hours across 11 packets | `docs/GATE-TASKS.md` |
| Days left after this plan | 21 (2026-11-12 to 2026-12-03) | Counted from the dates above |

Every hour estimate below is an Assumption made by this audit. No estimate is measured, and none comes from a saved run. Gate packet hours are the exception: they are the time boxes already written in `docs/GATE-TASKS.md`. The working capacity is also an Assumption: this plan uses 80 productive hours for one maintainer across the 21 days. If the real capacity differs, move the cut line in section 4 and keep the order.

Ordering rule: items are ordered by demo impact first (does a judge see or feel it), then by effort (cheaper first when impact ties), then by dependency. An item that blocks others sits above them whatever its own impact.

## 2. Ordered items

Owner role is the maintainer for every item. A second person is not assumed. Definition of done (DoD) states what must be true and how it is checked. A DoD never claims a gate result before a saved file produces it, per `.kiro/steering/honesty.md`.

| Rank | Item | Gaps | Hours | Depends on | Definition of done |
|---|---|---|---|---|---|
| R01 | Decide what the gate does on 2026-11-13 and write the decision down | GAP-001 | 0.5 | none | A dated Decision entry says whether the gate date moves, narrows or runs as written, names which of G1 to G5 can be measured on that date, and states that thresholds do not change. The entry does not fill any Result cell. |
| R02 | Get AWS access and choose the vision model (packet T-GATE-01) | GAP-007 | 2 | none | A redacted call log exists under `evidence/gate/g5/`, the model id is read from `BEDROCK_MODEL_ID`, budget alarms exist, and decision D-007 is closed. A pricing figure appears only for models listed in `docs/COST.md`. |
| R03 | Choose and clear both demo clips (packet T-GATE-02, then a second clip with speech) | GAP-003, GAP-023 | 3 | none | Clip A and clip B each have a provenance entry quoted from a page that was opened, or stay Decision pending with two options and no rights claim. Clip B states whether its dialogue already has captions, which settles the open question in GAP-023 for the demo. |
| R04 | Settle the category and turn deadlines and optional prizes into tasks | GAP-013, GAP-043 | 1.5 | none | Category chosen and recorded under T-036, or Decision pending with a date no later than 2026-11-20. The credit request deadline of 2026-12-01 and each optional prize have a task id and a due date. |
| R05 | One spec pass that removes the contradictions the slice depends on | GAP-004, GAP-005, GAP-006, GAP-009, GAP-010, GAP-011, GAP-016, GAP-017, GAP-018, GAP-019, GAP-020, GAP-021, GAP-022 | 6 | R01 | Each gap has its fix written in the owning spec file. `npm run spec:check` and `npm run links:check` pass. One analysis orchestration sequence replaces the two conflicting diagrams. One stage order appears in all five documents. An identity and ownership section exists, even if its first implementation is a single invite code. |
| R06 | Run the gate packets that can run without each other, in dependency order | GAP-001, GAP-002 | 23 | R02, R03 | Packets T-GATE-03 to T-GATE-08 are run in the order in `docs/GATE-TASKS.md`. Each saved file lands under `evidence/gate/`. Failed runs are saved too. Only then is `docs/GATE.md` filled by T-GATE-10. |
| R07 | Build the vertical slice: lifecycle, scheduler, codec, a read-only Studio on a stored bundle, review gate, export and Listen mode | GAP-002, GAP-012, GAP-025, GAP-026 | 28 | R05, R06 | A person can open a stored bundle, review each cue by keyboard, approve or reject, see placement, play Listen mode, and export WebVTT that holds exactly the approved cues. The extended pause has one decided playback behavior. Gap editing has a keyboard path. Property tests P1 to P10 that apply pass. |
| R08 | Rewrite the demo script around what exists, and make demo mode | GAP-015, GAP-014 | 9 | R07 | The script shows only behavior present on the recording day. It includes Listen mode and the extended pause. A demo mode runs from a stored bundle with a real run's date and commit recorded. At least one real Kiro hook or agent run is recorded under `evidence/` and described in `KIRO_USAGE.md`. |
| R09 | Booth shell: skip link, landmarks, live region host, error pages and security headers | GAP-034, GAP-039, GAP-040, GAP-042, GAP-047 | 5 | R05 | The shell has a skip link, landmarks, one live region host and a not found and an error page. Security headers are set. The forced colors rule is no longer overridden by the base focus rule. Missing security controls have a requirement or are listed as out of scope with a reason. |
| R10 | Make the UI decisions that the slice screens need | GAP-011, GAP-024, GAP-027, GAP-028, GAP-029, GAP-030, GAP-031, GAP-032, GAP-033, GAP-049, GAP-050, GAP-052, GAP-054, GAP-055 | 5 | R05 | Each decision is entered in `ghost-narrator-ui/ui.md` or its decision log and matches [`04-ui-design-spec.md`](04-ui-design-spec.md). Failure, cancel and conflict states exist for the slice screens. Short cue blocks have a target size fallback. Bracket keys mean one thing. |
| R11 | Documentation hygiene pass | GAP-036, GAP-037, GAP-038, GAP-041, GAP-044, GAP-045, GAP-046, GAP-048, GAP-051, GAP-053, GAP-056 | 4 | none | Stale counts, ids and file names are fixed. The scene filter numbers cite their raw data or are relabeled. External facts in copy carry a retrieval date. A short browser list is written (it is a statement of intent, not a test result). The contrast gate lists the missing pairs. `npm run style:check`, `links:check`, `spec:check` and `kiro:check` pass. |
| R12 | Submission package | GAP-043 | 6 | R08 | Kiro usage write-up, public repository check, license check, video under 3 minutes with captions, and the checklist in `docs/SUBMISSION-CHECKLIST.md` verified by the maintainer. Boxes are ticked only by the maintainer. |

Sum of hours: 93. GAP-043 appears in both R04 and R12 on purpose: R04 plans the tasks, R12 does the work.

## 2a. Status of each item after the fix pass

Statuses use the same words as [`02-findings.md`](02-findings.md). Hours were not tracked, so none is reported. Commit hashes exist on this branch.

Status note, added 2026-11-14. The R07 row below says the export builder and Listen mode are not built. That is out of date. `core/src/export.ts` and `apps/booth/components/export/ExportPanel.tsx` exist, `apps/booth/components/listen/ListenMode.tsx` exists, and `apps/booth/components/player/player-logic.ts` holds the extended cue pause. A grep of `apps/booth` for gap editing found no code, so the gap editing part of R07 still holds. The other rows were not re-checked for this note.

| Item | Status | What was done and what remains |
|---|---|---|
| R01 | Partially done | ADR 0010 records the gate date options as Proposed (1ea1a62) and PC-T14 breaks the loop (0662ce8). No dated owner decision, and no Result cell is filled. |
| R02 | Not done | Needs real AWS access and a model choice by the owner. |
| R03 | Not done | Print rights are recorded as an open owner decision (944321f). No clip is cleared. |
| R04 | Partially done | Tasks T-039 to T-042 added (891bbbe) and ADR 0011 is Proposed with a due date of 2026-11-20 (1ea1a62). The category is not chosen. |
| R05 | Mostly done | The spec fixes landed (0662ce8 to fc2f2a2). GAP-005 and GAP-006 are specified and implemented in core and the worker handler but have no HTTP route or session. GAP-018 stays partial: P4 fails for greedy. |
| R06 | Not done | The gate packets were not run and no file was saved under `evidence/gate/`. |
| R07 | Partially done | Core lifecycle, scheduler and codec exist (f61297d to 3b07425), plus a fixture-backed Studio review (6baa5b5). The export builder, Listen mode, gap editing and the extended pause playback are not built. |
| R08 | Partially done | DEMO-SCRIPT lists what exists today (488923d) and KIRO_USAGE states no run is recorded (439d9f0). The script is not rewritten for a slice, no demo mode exists, no Kiro run is recorded. |
| R09 | Mostly done | Forced colors rule fixed (794a2ca). Shell, error pages and headers built (0b1e75f). The CSP still allows inline scripts until a nonce is added. Nothing was tested in a browser. |
| R10 | Partially done | Proposed decisions UD-022 to UD-033 recorded for owner confirmation (c2998e4). Review keys partly built (6baa5b5). Failure, cancel and conflict states and the bracket key rule are not built. GAP-011 is settled in ADR 0012, pending the owner. |
| R11 | Mostly done | Fixed: GAP-037, 041, 045, 046, 048, 051, 053. Partial: GAP-036, 038, 044, 056 (labels and proposals only). |
| R12 | Not done | No submission package work is recorded. Dates are unchanged. |

GAP-008 (schedule slack) is not changed by any fix. GAP-035 is deferred as D2 and now has ADR 0013 (Proposed).

## 3. Item notes

### R01 Gate decision (GAP-001)

The gate prerequisites form a loop and nothing it measures exists, so the gate cannot pass as written on 2026-11-13. This audit does not choose the outcome. It asks for a written, dated decision before the day starts. A borderline result is a fail under `docs/GATE.md`, and the plan keeps that rule.

### R02 and R03 (GAP-007, GAP-003, GAP-023)

They have no dependency and unblock the most work. Run them in parallel with R01 and R04 on day one. R03 also feeds G2 and G3, because the clip is their input.

### R05 Spec pass (the largest group of Medium and High fixes)

Fix the specs before code reads them. Cost of a fix rises sharply once code depends on the wrong version. The group is ordered by what blocks the slice: the orchestration sequence (GAP-004), identity (GAP-005, GAP-006), the approve guard (GAP-009), contract fields (GAP-010, GAP-021, GAP-022) and the lifecycle (GAP-011, GAP-016). GAP-017, GAP-018 and GAP-019 are scheduler spec fixes and must land before T-GATE-06 starts, so move them first inside the item if T-GATE-06 starts early.

### R07 Vertical slice (GAP-002)

GAP-002 is closed only for the slice, not for every requirement area. The other areas stay Planned. GAP-012 and GAP-026 are listed here because the demo moment "drag a gap wider" and the extended pause both need a decided behavior before the slice screen can be built. GAP-025 matters because Listen mode plays for the whole clip while cue audio links expire in minutes.

### R08 Demo script (GAP-015, GAP-014)

Follow the rule in `docs/DEMO-SCRIPT.md`: show only behavior that exists on the recording day, and cut a segment that is not built. The recorded Kiro run must be real. If no hook or agent run happens, say so in `KIRO_USAGE.md` and do not imply otherwise.

## 4. Cut line

Cumulative hours, in order. The cut line uses the 80 hour capacity Assumption from section 1.

| After item | Cumulative hours | Line |
|---|---|---|
| R01 | 0.5 | Above |
| R02 | 2.5 | Above |
| R03 | 5.5 | Above |
| R04 | 7 | Above |
| R05 | 13 | Above |
| R06 | 36 | Above |
| R07 | 64 | Above |
| R08 | 73 | Above |
| R09 | 78 | Above, last item inside the line |
| R10 | 83 | Below the line |
| R11 | 87 | Below the line |
| R12 | 93 | Below the line, but see the rule next |

Rule for what happens at the line:

1. R12 cannot be cut. A submission that is not made scores nothing. If hours run short, cut R09 to its skip link, landmarks and live region host first, then cut R10 and R11 to the items a demo screen touches.
2. R06 may shrink. If G4 passes with the minimal scheduler and the others cannot run, record that plainly in `docs/GATE.md` and apply the decision rule as written.
3. R07 may shrink to the review gate and the export. Listen mode is the next cut. State the cut in the demo script.
4. The 2026-12-01 credit request (R04) and the 2026-12-03 submission day are fixed dates. Work backward from them.

The cut line is not a prediction. It follows from an Assumption about capacity that this audit could not measure.

## 5. Do not build list

These are tempting and do not help a judge in the time left.

| Item | Reason | Related gap |
|---|---|---|
| A mobile app | No mobile app is specified. The responsive Booth layout is the mobile answer, per [`04c-ui-screens.md`](04c-ui-screens.md). | GAP-044 |
| A real account system with passwords | An invite code or a single owner key covers the demo and keeps the identity section honest. | GAP-005, GAP-006 |
| Live generation during the recorded demo | Demo mode runs from a stored bundle from a real run. Live calls add cost and risk. | GAP-015 |
| The dynamic program scheduler | The greedy version with its stated fallback is enough for the slice, and the dynamic version can break property P4. | GAP-018 |
| Real time collaboration, comments or sharing | Out of scope for the pre-alpha slice. | none |
| Full Tailwind, shadcn and base-ui adoption before the slice works | Adopt only what a slice screen needs after R05 settles the token import. | GAP-035 |
| Dark mode and density variants beyond tokens | Specified in [`04a-ui-tokens.md`](04a-ui-tokens.md). Build after the slice. | GAP-049 |
| Voice cloning, new voice types or extra languages | Settings scope stays as the requirements and `docs/COST.md` basis say. | GAP-030 |
| Optional prize extras that need new code | Social Blitz and Bonus Blog need no code. Skip the Crew prize repository unless R12 is finished early. | GAP-043 |

## 6. Fake it honestly list

Allowed shortcuts, each with the label that keeps it honest. None may be shown as a finished feature.

| Shortcut | Honest label | Rule from `honesty.md` |
|---|---|---|
| Demo mode plays a stored bundle | Screen says "Demo data from a recorded run" with the run date and commit | Rule 1: no fabricated evidence |
| Scheduler runs in the browser on in-memory state in demo mode | Banner states nothing is saved and nothing is sent | Rule 2: plain status |
| Identity is one invite code | Specs say "single invite code" and name it as the first implementation, not a full model | Rule 2 |
| Listen mode uses recorded audio for the demo bundle | Text says audio was generated before the demo | Rule 1 |
| Cost per minute | Show the G6 figure only after it is computed from the G1 run. Before that show "Not measured" | Rules 3 and 9 |
| Draft quality | Show G2 only after a person rated at least 20 cues. Do not write a percentage before | Rules 1 and 8 |
| Accessibility | Say "supports a WCAG 1.2.5 workflow". Never claim conformance | Rule 4 |
| Kiro usage | Describe only hooks, agents and property tests that ran, and link their saved output | Rule 1 |
| Screen reader testing | Say what was tested, with which reader and browser, and when. Otherwise say "not tested" | Rule 1 |

## 7. Placement of every finding

Every finding in `02-findings.md` appears below, in a remediation item or in the deferred table. No id is left out.

| Id | Placed in | Id | Placed in | Id | Placed in |
|---|---|---|---|---|---|
| GAP-001 | R01, R06 | GAP-020 | R05 | GAP-039 | R09 |
| GAP-002 | R06, R07 | GAP-021 | R05 | GAP-040 | R09 |
| GAP-003 | R03 | GAP-022 | R05 | GAP-041 | R11 |
| GAP-004 | R05 | GAP-023 | R03 | GAP-042 | R09 |
| GAP-005 | R05 | GAP-024 | R10 | GAP-043 | R04, R12 |
| GAP-006 | R05 | GAP-025 | R07 | GAP-044 | R11 |
| GAP-007 | R02 | GAP-026 | R07 | GAP-045 | R11 |
| GAP-008 | Deferred D1 | GAP-027 | R10 | GAP-046 | R11 |
| GAP-009 | R05 | GAP-028 | R10 | GAP-047 | R09 |
| GAP-010 | R05 | GAP-029 | R10 | GAP-048 | R11 |
| GAP-011 | R05, R10 | GAP-030 | R10 | GAP-049 | R10 |
| GAP-012 | R07 | GAP-031 | R10 | GAP-050 | R10 |
| GAP-013 | R04 | GAP-032 | R10 | GAP-051 | R11 |
| GAP-014 | R08 | GAP-033 | R10 | GAP-052 | R10 |
| GAP-015 | R08 | GAP-034 | R09 | GAP-053 | R11 |
| GAP-016 | R05 | GAP-035 | Deferred D2 | GAP-054 | R10 |
| GAP-017 | R05 | GAP-036 | R11 | GAP-055 | R10 |
| GAP-018 | R05 | GAP-037 | R11 | GAP-056 | R11 |
| GAP-019 | R05 | GAP-038 | R11 | | |

### Deferred findings

| Id | Deferred as | Reason | Revisit |
|---|---|---|---|
| GAP-008 | D1 | The finding is about schedule slack. This plan is the response: it sets the order, the hours and the cut line in section 4. No further action exists outside tracking the plan. | At each weekly check against section 4 |
| GAP-035 | D2 | Adoption of Tailwind, shadcn and base-ui waits until R05 settles the token import and the slice shows what it needs. The "Do not build" list records the same limit. Only the instruction conflict is fixed, inside R09 and R11 if time allows. | After the slice, if time remains |

Two findings also have a part that is deferred even though the finding is placed. GAP-024 (screen reader key collisions) is placed in R10 for the design decision, but the test with a real screen reader is deferred until the Studio exists and is listed as not verified in [`06-residual-risk.md`](06-residual-risk.md). GAP-044 (browser matrix) is placed in R11 for a written list only. Testing in each browser is deferred for the same reason.

## 8. Checks to run after each item

Run `npm run style:check`, `npm run links:check`, `npm run kiro:check` and `npm run spec:check` after every documentation item. Run `npm run format:check`, `npm run lint`, `npm run typecheck` and `npm test` after every code item. `npm run tokens:check` and `npm run ui:contrast` run after any token change. A failed run is saved and reported, not hidden.

## 9. Limits

The hours and the capacity are Assumptions. The audit ran nothing, so no item has been tried. Item order could change if the gate decision in R01 changes the build or fall back path: if the decision is to fall back, this whole plan is replaced by a plan for "The Ferryman" and the findings that remain true are those about process, honesty and the submission.

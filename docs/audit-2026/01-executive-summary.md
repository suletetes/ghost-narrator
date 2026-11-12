# Audit 2026, part 01: executive summary

Status: audit result as of 2026-11-12, with a status note added after the fix pass in section 1a. The verdict and the tables in sections 1 to 7 describe the repository on the audit date, not today. This summary rests on the findings register in [`02-findings.md`](02-findings.md). Every count and id below is taken from that file. The baseline and the inventory are in [`00-confirmation-and-inventory.md`](00-confirmation-and-inventory.md).

## 1. Verdict

Ghost Narrator is a well specified and honestly labeled pre-alpha project that is not yet a product. Its documents are consistent enough to build from, and its repository checks all pass (290 tests, style, links, specs, tokens and contrast). What it lacks is code: the studio is one static page, `core/` holds types only, and none of the 44 module tasks has started. The audit found 56 gaps: 3 Critical, 13 High, 28 Medium and 12 Low.

Health by area, judged on the date of this audit (2026-11-12):

| Area | Health | Basis |
|---|---|---|
| Specifications and traceability | Good | 192 requirement ids, checked by `npm run spec:check`; a handful of contradictions, see GAP-017, GAP-020 and GAP-009 |
| Honesty of claims | Good | Planned and Decision pending labels carry owner task ids; one weakness in measured numbers, see GAP-038 |
| Design system and UI specification | Good, with drift | Tokens are machine checked; prompts and ui.md disagree in places, see GAP-029, GAP-011 and GAP-049 |
| Implementation | Not started | See GAP-002 |
| Security design | Incomplete | No identity or ownership model, see GAP-005 and GAP-006 |
| Accessibility of the product | Specified, untested | Nothing exists to test; see GAP-024 and GAP-027 |
| Demo and submission readiness | At risk | See section 5 |

## 1a. Status after the fix pass

A fix pass on branch `audit/aggressive-audit-and-ui-spec` has since changed specs, core code, the worker, the Booth shell and the Studio review slice. Each finding in [`02-findings.md`](02-findings.md) now has a Status line with commit hashes, and section 3a there holds the tally. Of the 56 findings: 19 Fixed, 18 Partially fixed, 4 Open and 15 Owner decision needed. The sections below are unchanged and still describe the audit date.

What changed:

- **Specs.** The gate dependency loop is broken (GAP-001, partial), one analysis orchestration, one stage order, identity, ownership, fresh measurement and supersession rules, frame rate and cast list are specified (GAP-004, 009, 010, 016, 019 to 022), and deadline tasks exist (GAP-043).
- **Code.** `core` now has contracts, the cue lifecycle, authorization, gap derivation, a greedy scheduler and a WebVTT codec, and `worker` has a review transition handler. Repository tests passed (452 passed, 1 expected fail for P4, 1 todo for P10) when this pass was last checked. Booth has a shell with a skip link, landmarks, a live region, error pages and security headers, and a Studio review page over a labelled fixture bundle.
- **Still failing or unbuilt.** Property P4 fails for the greedy scheduler (GAP-018, counterexample in `evidence/pbt/2026-11-12-p4-greedy-counterexample.md`). The 2026-11-13 gate has not run and no Result cell is filled. No HTTP route, session or invite endpoint exists (GAP-005, GAP-006). The export builder, Listen mode, upload and analysis stages are not built (GAP-002).
- **Needs the owner.** Gate date (ADR 0010), category (ADR 0011), un-approve and the reject note (ADR 0012, GAP-011), Tailwind, shadcn and base-ui (ADR 0013), film print rights (GAP-003), CI files on main (GAP-036) and the proposed UI decisions UD-022 to UD-033.

Not done, and not something an agent can do: no browser, keyboard-only or screen reader test, no AWS or Bedrock run, no recorded Kiro run, no demo video, no gate result. See [`06-residual-risk.md`](06-residual-risk.md).

## 2. Counts by severity

These are counts of findings made on the audit date; fixing a finding does not remove it from the register. They equal the table in section 3 of `02-findings.md`.

| Severity | Findings |
|---|---|
| Critical | 3 |
| High | 13 |
| Medium | 28 |
| Low | 12 |
| Total | 56 |

## 3. The eight highest-risk gaps for the hackathon

Ranked by the chance that each one stops a working demo or a valid submission.

| Rank | Id | Gap | Why it ranks here |
|---|---|---|---|
| 1 | GAP-001 | The 2026-11-13 gate has not run, and its prerequisites depend on each other in a loop | The build or fall back decision is due tomorrow, and the gate cannot pass as specified because its prerequisites form a loop and nothing it measures exists. |
| 2 | GAP-002 | No requirement area has behavior code: the studio is one static page | No requirement area has behavior code. The studio is one static page, so no segment of the demo script has a screen. |
| 3 | GAP-003 | The demo data path is empty and the film print rights are unresolved | There is no cleared clip, no catalog and no real pipeline run, and `/demo` is the only surface judges can use without signing in. |
| 4 | GAP-007 | Model choice, AWS access and cost per minute are undecided or unmeasured | No model is chosen and no AWS access is recorded. Draft quality, cost per minute and the worker design all wait on it. |
| 5 | GAP-008 | The schedule has no slack on the critical path | About three weeks remain and the critical path from the gate to the video has one buffer day. The accessibility pass is the item most likely to be cut. |
| 6 | GAP-004 | Nothing owns the analysis run: no orchestrator, no progress writer, two conflicting diagrams | Nothing runs the seven analysis stages or stores their state, and two diagrams disagree on who calls the model. |
| 7 | GAP-005 | The approval gate is not enforceable: no identity or authorization model exists | The claim that a person approves every line has no identity behind it. Any HTTP client can call the approve route. |
| 8 | GAP-015 | The demo script is not feasible as written | The script needs live generation, two cleared clips and features that are Planned, and it leaves out Listen mode and the Extended pause. |

Close behind them: GAP-011 (the approve action and its Undo contradict the lifecycle), GAP-012 (the gap editor and the drag moment have no specification) and GAP-014 (no recorded Kiro run exists).

## 4. What is genuinely strong

- **Honest status.** Every unbuilt item is labeled Planned or Decision pending with a task id. The honest claim appears word for word in the steering, specs and docs, and no document claims WCAG conformance. The Kiro usage file says plainly that no hook, agent or property test has run.
- **Requirements discipline.** 192 requirement ids in EARS form, one SHALL each (with a short allowlist), mapped to tasks by `traceability.md` and enforced by a checker. The ten scheduler properties are written before the algorithm, with a stated fallback if the greedy version fails two of them.
- **A product idea that fits the audience.** The cue list is the primary editor, the timeline is read-only with a text equivalent, status is always a word, and Listen mode announces text only on request so it does not talk over a screen reader. These choices are in the design, not added later.
- **Repository gates.** Style, links, kiro folder, spec integrity, token drift and contrast checks exist and pass at baseline, along with lint, type checks and 290 tests. The Booth token copy matches its source, and the sync script solves the Vercel root directory problem with a drift check.
- **Security thinking.** Video content, OCR text and model output are treated as untrusted data, with a concrete prompt injection example. MCP tools have no auto approval, third party servers are pinned, and the local server is disabled until it is built.
- **Decisions are written down.** Nine ADRs, a visual identity record with the reason the first design was dropped, a living UI decision log, and cost numbers labeled Verified or Assumption.

## 5. Demo readiness verdict

**Not ready, and not on track as scheduled.** The verdict below is as of 2026-11-12 and is not changed by the fix pass: no demo segment is newly recordable and the gate has not run. On 2026-11-12 a judge who opens the app reads one paragraph. The gate is tomorrow and cannot pass as written (GAP-001). The demo path depends on a chain that has not started: gate review, core, worker, a real pipeline run on a cleared clip, then demo mode (GAP-003, GAP-008).

Readiness of each moment in `docs/DEMO-SCRIPT.md`:

| Segment | Needs | State today |
|---|---|---|
| Title and context | Nothing built | Ready to record |
| Upload and drafts | Upload, worker, model, orchestration | Not started (GAP-004, GAP-007) |
| Title card read aloud | Detection, OCR, read-aloud blocks | Not started |
| Review gate by keyboard | Studio, lifecycle, identity | Not started (GAP-005) |
| Speech guarantee on clip B | A cleared clip with speech, speech map, scheduler | Clip not chosen (GAP-003) |
| Drag a gap in the demo | Gap editor, browser scheduler | Not specified (GAP-012) |
| Export | Codec, export builder | Not started |
| Kiro artifacts | Recorded runs | Files exist, runs do not (GAP-014) |

What would change the verdict to ready, in order:

1. Decide today whether the gate moves or narrows, and record it (GAP-001).
2. Get model access and choose the model (GAP-007). Choose and clear both demo clips (GAP-003).
3. Write the identity and ownership section and the analysis orchestration sequence (GAP-005, GAP-006, GAP-004).
4. Freeze a vertical slice: lifecycle, scheduler, codec, a read-only Studio on a stored bundle, review gate, export and Listen mode (GAP-002).
5. Rewrite the demo script around that slice (GAP-015) and schedule recorded Kiro runs (GAP-014).

## 6. How to use the register

Work the Critical findings first, then the High findings in the order listed, because the first few change the plan for the rest. Medium findings are cheap to fix while the specs are still open and expensive after code depends on them. Low findings can be fixed in one documentation pass with the link and spec checks as a safety net.

## 7. Limits

The audit read specifications and one placeholder page. It ran no browser, no screen reader and no external link fetch. Severity reflects the effect on a hackathon demo and submission. See section 1 and section 8 of `02-findings.md` for the evidence base and limits.

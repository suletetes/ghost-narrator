# Audit 2026, part 06: residual risk statement

Status: audit result, docs only. This file states what stays risky after the plan in [`05-remediation-plan.md`](05-remediation-plan.md) is carried out, what the audit assumed, and what it did not verify. Finding ids come from [`02-findings.md`](02-findings.md). Date of the audit: 2026-11-12. Section 1a was added after the fix pass; sections 3 and 4 describe the audit itself and are unchanged.

## 1. What remains risky after remediation

Even if every item in the plan is finished, these risks remain.

| Id | Residual risk | Related gaps | Why it stays | Level |
|---|---|---|---|---|
| RR-01 | The core idea may fail its own gate. Draft quality, title card reading and scheduler properties are unmeasured | GAP-001, GAP-007 | A plan can make the gate runnable. It cannot make it pass. A borderline result is a fail under `docs/GATE.md` | High |
| RR-02 | The calendar is too short for the slice plus the submission package | GAP-008, GAP-002 | The 80 hour capacity and every hour estimate are Assumptions. The critical path has little slack | High |
| RR-03 | Clip rights stay unresolved or a chosen print turns out not to be public domain in the claimed way | GAP-003 | The check needs a page the maintainer opens. This audit made no rights claim and fetched nothing | Medium |
| RR-04 | Model output can be wrong or misleading, and a tired reviewer can approve it | GAP-005, GAP-007 | The approval gate reduces the risk and does not remove it. Confidence display helps a reader and does not prove a cue is correct | Medium |
| RR-05 | Identity stays minimal (an invite code), so isolation between visitors is weak | GAP-005, GAP-006, GAP-039, GAP-040 | The plan allows a single code as a first step. Prompt injection from video text and OCR output is reduced by design and not proven absent | Medium |
| RR-06 | Cost per video minute may exceed the free access promise | GAP-007, GAP-042 | No figure is measured. Free access through 2027-01-29 depends on a number that does not exist yet | Medium |
| RR-07 | The first real screen reader test may find that single key shortcuts collide with reader keys | GAP-024, GAP-052 | Nothing was tested. The fix can change the review key design late | Medium |
| RR-08 | Cue audio links expire in minutes, so long playback can fail during the demo | GAP-025, GAP-026 | A design is decided in the plan. Behavior is untested | Medium |
| RR-09 | Browser and device coverage is a written list, not a test result | GAP-044 | Nothing exists to test across browsers yet | Medium |
| RR-10 | Kiro usage may read as configuration only if no recorded run is made | GAP-014 | A hook or agent run must be real and saved. If time is short it is the first thing skipped | Medium |
| RR-11 | Facts quoted from outside the repo may be stale or wrong | GAP-038, GAP-056 | External facts were not re-fetched. Measured numbers have no raw data in the repo yet | Low |
| RR-12 | Design drift returns when code and the UI spec diverge | GAP-029, GAP-049 | Prompts, ui.md, DESIGN and the audit UI spec are separate texts. Only tokens and contrast are machine checked | Low |
| RR-13 | Naming overlap with a 2026 entry named "Ghost Captions" | none | Recorded in `.kiro/steering/honesty.md`. A rename stays possible and is not part of this plan | Low |

## 1a. What an agent cannot fix

The fix pass changed documents, code and tests. These items need a person, a real account or a real device, and remain open whatever the code state.

| Item | Why an agent cannot do it | Related gaps |
|---|---|---|
| Film print rights and clip clearance | Needs a rights check on pages the owner opens, and a decision. No rights claim is made anywhere in the repo | GAP-003, GAP-023 |
| Real AWS and Bedrock runs | Needs the owner's AWS account. No model, latency, quality or cost figure is measured | GAP-007, GAP-042 |
| Real browser, keyboard-only and screen reader measurement | The Studio slice exists but was only unit tested in a node environment. No browser or screen reader was used | GAP-024, GAP-034, GAP-044 |
| Demo video recording | Needs a recorded run of behavior that exists on the day, and the owner | GAP-015 |
| Recorded Kiro hook, agent and Crew runs | Needs real Kiro sessions with saved output | GAP-014 |
| Gate results | Results need real runs and are filled only from saved files. No Result cell is filled and P4 currently fails for greedy | GAP-001, GAP-018 |
| Owner decisions | Gate date (ADR 0010), category (ADR 0011), un-approve and reject note (ADR 0012), Tailwind, shadcn and base-ui (ADR 0013), CI files on main, the proposed UI decisions UD-022 to UD-033, the P4 choice (D-009) | GAP-001, GAP-011, GAP-013, GAP-018, GAP-035, GAP-036 and the proposals in GAP-012, GAP-024 to GAP-033, GAP-044, GAP-052, GAP-054, GAP-055 |
| Re-checking external facts and WCAG numbers | Needs fetching primary sources | GAP-056 |
| Schedule slack | A calendar limit, not a code fix | GAP-008 |

## 2. Assumptions

| Id | Assumption | If it is wrong |
|---|---|---|
| A1 | One maintainer works alone with about 80 productive hours across 21 days | The cut line in section 4 of the plan moves. The order stays |
| A2 | The gate date of 2026-11-13 and the submission dates are as written in `docs/GATE.md` and `docs/SUBMISSION-CHECKLIST.md` on 2026-11-12 | The plan dates change. Check `kiroween.md` again |
| A3 | `apps/booth` is the staff-facing web app and no mobile app is intended | Part 03 and the UI spec need a mobile section |
| A4 | The repository state on branch `audit/aggressive-audit-and-ui-spec` equals `main` at `e48432340adc56341bb3b52a7af26816eff5417f` plus audit files | Findings cite lines that may have moved |
| A5 | Severity is judged by effect on a hackathon demo and submission | A production review would rank some Low items higher, for example headers and ownership |
| A6 | The stated baseline in part 00 (290 tests, all checks passing) was true when run | Counts in part 01 change |
| A7 | The word "Verified" in `docs/COST.md` rows is accurate | Cost statements in the plan inherit the error |

## 3. What this audit did not verify

Each line is a fact about the audit, stated plainly.

| Not done | Consequence |
|---|---|
| No browser run. The Booth page was read as source, not opened | Every statement about rendering, focus order, responsive behavior and forced colors is a reading of text. None is observed |
| No screen reader use. No NVDA, JAWS, VoiceOver or TalkBack session | Findings such as GAP-024 are marked not tested. The WCAG 2.2 AA matrix in [`04d-ui-journeys-and-acceptance.md`](04d-ui-journeys-and-acceptance.md) is a plan, not a result |
| No Kiro run. No hook, agent, spec task or property test was executed through Kiro | GAP-014 rests on reading `.kiro/` and `KIRO_USAGE.md`. Nothing here shows a hook fires |
| No external link was fetched. Only internal links were checked by `npm run links:check` | Outside URLs, prices, deadlines, rules and standards may have changed |
| No Stitch export exists, so none was reviewed. The audit reviewed prompts and design text only | Findings on Stitch weaknesses (GAP-029) concern the prompts, not generated screens. No screen was compared to pixels |
| Skills were partly read. Of 2860 skills, thirteen were opened, mostly their opening sections. Ten named skills were not opened. Bundled playbooks were not opened | Method claims in part 00 are limited to the table there. No skill was run as a tool |
| WCAG criterion numbers, names and thresholds (for example the 24 pixel target size rule and the W3C H96 technique) were written from memory of the published standards. They were not re-fetched | A number may be off. Re-check each against the W3C text before quoting it (GAP-056) |
| Contrast ratios in [`04a-ui-tokens.md`](04a-ui-tokens.md) were computed from token values by hand and by the repository's own script, not by a browser or an independent checker | A rounding or formula mistake would not be caught. `npm run ui:contrast` covers only its listed pairs (GAP-045) |
| No AWS call, no Bedrock call, no cost measurement | No cost, latency or quality figure in this audit is measured. The only figures used are those already labeled in the repo |
| No user, blind or low-vision contact, or rater took part | Nothing in the UI spec is validated with users. G7 outreach has not been sent as far as the repo shows |
| No security test. No dependency scan beyond what the repo's own checks do | Security findings are design findings, not exploit results |
| No performance test of any kind | Nothing is known about speed or size |
| No legal review of film rights, licenses or terms | GAP-003 is a process gap. It is not a legal opinion |
| The remediation hours were not tried | They are Assumptions |

## 4. Confidence levels

Confidence is the audit's own judgment, not a measured quantity. The labels are High, Medium and Low, and each has a basis.

| Statement | Confidence | Basis |
|---|---|---|
| The repository had no behavior code and the studio was one static page on 2026-11-12 | High | Direct reading of the files and the inventory in part 00 |
| The 56 findings exist as written in the register | High | Counts agree between parts 01 and 02 |
| The gate cannot pass as written on 2026-11-13 | Medium | Based on the dependency loop in the documents. The maintainer may have information not in the repo |
| Spec contradictions (stage order, Undo, pure scheduler) are real | High | Cited by file and line in the register |
| The ranking of the top eight risks | Medium | A judgment about demo impact |
| Accessibility findings that depend on behavior | Low | Nothing was tested |
| The remediation hours and the cut line | Low | Estimates from reading, not from work done |
| Contrast numbers | Medium | Computed, not independently re-checked |
| WCAG numbers and technique names | Medium | Written from memory of the standard |
| The UI specification will hold up in a real build | Low | No build, no Stitch export, no user, no screen reader |
| The honesty of repo claims at the time of the audit | Medium | The audit found weak spots (GAP-038, GAP-056) and no fabricated evidence. It did not check external sources |

## 5. What would raise confidence cheaply

1. Open the Booth page in two browsers and one screen reader, and note the results with the date. It takes about an hour and turns several "not tested" labels into facts.
2. Re-check every WCAG number and every outside date against its primary source and write the retrieval date beside it.
3. Run one real Kiro hook and save the output.
4. Run the gate packets and save the files.
5. Ask a blind or low-vision contact to try the review flow. Record the reply only with permission to quote.

## 6. Closing statement

The audit supports one conclusion with high confidence: the project is well specified, honestly labeled and not yet a product. It supports a second conclusion with medium confidence: the plan in part 05 is the cheapest order of work that leaves a demo that shows only things that exist. It does not support any claim about quality, cost, speed, security or accessibility of running software, because no software ran. Ghost Narrator supports a WCAG 1.2.5 workflow as a goal. This audit makes no conformance claim.

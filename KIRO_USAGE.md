# How Kiro is used in Ghost Narrator

**Hackathon:** Kiroween 2026. Category: Decision pending, owner T-036.
**Status:** Pre-alpha. This file is the working structure of the write-up, answering the official questions in `kiroween.md`. It is filled in as work is done. Owner: task T-035.

## How to read the tables

- **Status** is one of Planned, In progress, Done. Done means the artifact file is committed. It does not mean a tool ran or that the result was good.
- **Proof** holds a commit SHA or an evidence path, and only for something that exists. A SHA is the commit that added the artifact file. It shows the file is committed, not that a tool ran. A blank cell means no proof exists, and the reason is given under the table. Where proof is blank, `docs/PROOF-MAP.md` says what is missing and who produces it.
- Status words are exactly Planned, In progress and Done.
- Claims about what Kiro did in a session need a session record in `evidence/`. Without one, the claim is not made.
- No finding, date or contribution is attributed to a tool unless a record exists.

## 1. Kiro IDE, CLI, Web, Crew

*Which Kiro apps were used, and how did they differ?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Kiro IDE session records | `evidence/kiro-ide/` | Planned | |
| Kiro CLI session records | `evidence/kiro-cli/` | Planned | |
| Kiro Web session records | `evidence/kiro-web/` | Planned | |
| Kiro Crew workflow definition | `.kiro/crew.md` | Done | 2f97f9a |
| Kiro Crew run outputs | `evidence/crew/` | Planned | |
| Comparison of the apps | This file, after real use | Planned | |

No claim about which app did what is made until the maintainer supplies records. Write the comparison from actual use only.

## 2. Custom agents

*Which agents were created, in which Kiro app, and what did they change?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| describer-critic | `.kiro/agents/describer-critic.md` | Done | 0da484f |
| continuity-keeper | `.kiro/agents/continuity-keeper.md` | Done | 0da484f |
| timing-auditor | `.kiro/agents/timing-auditor.md` | Done | d76ea52 |
| accessibility-reviewer | `.kiro/agents/accessibility-reviewer.md` | Done | f1aea2e |
| security-reviewer | `.kiro/agents/security-reviewer.md` | Done | f1aea2e |
| test-engineer | `.kiro/agents/test-engineer.md` | Done | f3e40a3 |
| Agent run outputs | `evidence/<agent>/` | Planned | |

Done means the prompt file is committed. It does not mean the agent has run. Run outputs are Planned (task T-037).

## 3. Agent hooks

*Which workflows were automated, and how did that help?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| style-check | `.kiro/hooks/style-check.kiro.hook` | Done | d06d0df |
| typecheck | `.kiro/hooks/typecheck.kiro.hook` | Done | 563b5b4 |
| pbt-on-core-change | `.kiro/hooks/pbt-on-core-change.kiro.hook` | Done | efe8ec4 |
| a11y-on-ui-change | `.kiro/hooks/a11y-on-ui-change.kiro.hook` | Done | d99d3ce |
| kiro-ignore-guard | `.kiro/hooks/kiro-ignore-guard.kiro.hook` | Done | 707e69d |
| prompt-injection-review | `.kiro/hooks/prompt-injection-review.kiro.hook` | Done | 83c51aa |
| spec-integrity | `.kiro/hooks/spec-integrity.kiro.hook` | Done | 10101a8 |
| link-check | `.kiro/hooks/link-check.kiro.hook` | Done | d4aba53 |
| validate-vtt (needs PC-T04) | `.kiro/hooks/validate-vtt.kiro.hook` | In progress | f05f464 |
| video-without-descriptions-lint (needs UC-T03) | `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | In progress | f2bbb7d |
| Hook files parse test (script run, not a hook run) | `scripts/check-hooks.test.ts` | Done | 7f305e4, `evidence/runs/2026-11-12-hooks-parse-test.md` |
| Redacted hook run logs | `evidence/hooks/` | Planned | |

Hook files are configuration. The parse test is an example-based test that checks the files are valid. It does not run a hook. A hook run log from inside Kiro is the only proof that a hook fired, and none exists yet. No real hook run has been recorded as of this edit, and no Kiro agent or Crew output has been recorded either. The Proof cells for hooks hold the commit that added the file. Two hooks are placeholders until their scripts exist. How to record a hook run: `evidence/HOW-TO-RECORD.md`.

## 4. Spec-driven development

*How was the spec structured, and how did it compare with vibe coding?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Umbrella requirements | `.kiro/specs/ghost-narrator/requirements.md` | Done | eddef03 |
| Umbrella design | `.kiro/specs/ghost-narrator/design.md` | Done | e120a85 |
| Umbrella tasks | `.kiro/specs/ghost-narrator/tasks.md` | Done | 42ad729 |
| Traceability matrix | `.kiro/specs/ghost-narrator/traceability.md` | In progress | 29d527d |
| Focused specs | `.kiro/specs/projectionist-core/`, `booth-studio/`, `usher-cli/`, `projectionist-mcp/` | Done | 50b6dbb, e2c0102, 8917e51, d66748b |
| Spec checks (REQ ids, tasks, traceability, data contracts) | `scripts/check-specs.mjs`, `scripts/check-specs.test.ts` | Done | `evidence/runs/2026-11-12-spec-check.md`, `evidence/runs/2026-11-12-test.md` |
| Comparison with vibe coding | This file, after the build | Planned | |

The traceability matrix is In progress because every row is Not started until code exists. The comparison needs real build experience. The contract checks in `scripts/check-specs.test.ts` are example-based tests, not property tests. Script runs of `npm run spec:check` and `npm run links:check` are recorded in `evidence/runs/`. They are not Kiro runs.

## 5. Steering docs

*Which steering strategy made the biggest difference?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Product | `.kiro/steering/product.md` | Done | bead6b1 |
| Honesty | `.kiro/steering/honesty.md` | Done | e8589d3 |
| Writing style (no em dashes) | `.kiro/steering/writing-style.md` | Done | 40040f9 |
| Accessibility | `.kiro/steering/accessibility.md` | Done | 9b6bfc4 |
| Security | `.kiro/steering/security.md` | Done | 9dab12c |
| Frontend, AWS, timing, testing, git workflow, description guidelines | `.kiro/steering/frontend.md`, `aws.md`, `timing.md`, `testing.md`, `git-workflow.md`, `description-guidelines.md` | Done | 5bf06f3, 17ac98c, f95c2fb, f0d9779, 6a34fed, 0df2638 |
| Style gate that enforces the writing rule | `scripts/check-style.mjs`, `scripts/check-style.test.ts` | Done | 1f16f81, `evidence/runs/2026-11-12-style-check.md` |
| Which one helped most | This file, after the build | Planned | |

The style rules are also enforced by `scripts/check-style.mjs`, so the rule does not depend on the model remembering it. The style-check test is an example-based test, not a property test. The evidence log is a script run, not a Kiro session. No record shows which steering file helped most.

## 6. MCP

*How did extending Kiro help?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Context7 docs server entry | `.kiro/settings/mcp.json` | Done | a0c1a9c |
| Projectionist server entry (disabled) | `.kiro/settings/mcp.json` | In progress | a0c1a9c |
| Projectionist server code | `mcp/projectionist/` | Planned | |
| Tools: detect_shots, detect_speech, extract_frames, read_title_cards | `.kiro/specs/projectionist-mcp/` | Planned | |
| Session proof of tool use | `evidence/mcp/` | Planned | |

The server is a scaffold. The entry stays disabled until the tools exist (task T-024).

## 7. Property-based testing

*Did it catch issues unit tests missed?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Ten properties defined | `.kiro/specs/ghost-narrator/design.md` section 7 | Done | e120a85 |
| fast-check installed | `package.json` | Done | 157ef46 |
| Property tests for core | `core/test/properties.test.ts` | In progress | not Done: P4 fails for the greedy scheduler |
| Seeds and fixes for failures found | `evidence/pbt/` | In progress | `evidence/pbt/2026-11-12-p4-greedy-counterexample.md` (seed, no fix yet) |

Property tests for core exist and were run from a shell with vitest and fast-check, not from a Kiro hook. One recorded failure exists: P4 fails for the greedy scheduler and no fix has landed. Whether Kiro caught anything is not claimed. Do not write a catch that did not happen.

## 8. Kiro powers

*Which powers and third-party integrations were used?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Usher Kiro Power | `apps/usher/` | Planned | |
| Powers used while building | This file, from the maintainer's records | Planned | |

Usher is owned by task T-023.

## Related files

- Official questions: `kiroween.md`
- Task list: `.kiro/specs/ghost-narrator/tasks.md` (T-035, T-037)
- Evidence rules: `evidence/README.md`

---

Last updated: 2026-11-12. Proof was checked against commit a4b5e54 and the script runs in `evidence/runs/`.

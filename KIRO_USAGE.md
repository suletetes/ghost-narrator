# How Kiro is used in Ghost Narrator

**Hackathon:** Kiroween 2026. Category: Frankenstein, locked in ADR 0016 (decision D-013, 2026-11-25). Owner T-036.
**Status:** Pre-alpha. This file answers the official questions in `kiroween.md`. Owner: task T-035. Each claim points to a file or a commit. Items not done are labelled Planned.

## How to read the tables

- **Status** is one of Planned, In progress, Done. Done means the artifact file is committed. It does not mean a tool ran or that the result was good.
- **Proof** holds a commit SHA or an evidence path, and only for something that exists. A SHA is the commit that added or changed the artifact file. It shows the file is committed, not that a tool ran. A blank cell means no proof exists, and the reason is given under the table. Where proof is blank, `docs/PROOF-MAP.md` says what is missing and who produces it.
- Status words are exactly Planned, In progress and Done.
- Claims about what Kiro did in a session need a session record in `evidence/`. Without one, the claim is not made.
- No finding, date or contribution is attributed to a tool unless a record exists.

## 1. Kiro IDE, CLI, Web, Crew

*Which Kiro apps were used, and how did they differ?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Kiro IDE session records | `evidence/kiro-ide/` | Planned | |
| Kiro CLI session records | `evidence/kiro-cli/` | In progress | `evidence/kiro-cli/2026-11-15-audit-session.md` (one session, no hook fired) |
| Kiro Web session records | `evidence/kiro-web/` | Planned | |
| Kiro Crew workflow definition | `.kiro/crew.md` | Done | 2f97f9a |
| Kiro Crew run outputs | `evidence/crew/` | Planned | |
| Comparison of the apps | This file, after real use | Planned | |

The repository does not record which Kiro app ran each session, so no claim about which app did what is made. The comparison is written from actual use only, after the maintainer supplies records. `evidence/crew/` does not exist yet, because no Crew run output is recorded.

## 2. Custom agents

*Which agents were created, in which Kiro app, and what did they change?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| describer-critic | `.kiro/agents/describer-critic.md` and `ghost-describer-critic.json` | Done | 0da484f, a5fa46b |
| continuity-keeper | `.kiro/agents/continuity-keeper.md` and `ghost-continuity-keeper.json` | Done | 0da484f, a5fa46b |
| timing-auditor | `.kiro/agents/timing-auditor.md` and `ghost-timing-auditor.json` | Done | d76ea52, a5fa46b |
| accessibility-reviewer | `.kiro/agents/accessibility-reviewer.md` and `ghost-accessibility-reviewer.json` | Done | f1aea2e, a5fa46b |
| security-reviewer | `.kiro/agents/security-reviewer.md` and `ghost-security-reviewer.json` | Done | f1aea2e, a5fa46b |
| test-engineer | `.kiro/agents/test-engineer.md` and `ghost-test-engineer.json` | Done | f3e40a3, d52479b, a5fa46b |
| Agent run outputs | `evidence/<agent>/` | Planned | |

Done means the prompt or config file is committed. It does not mean the agent has run. Run outputs are Planned (task T-037). The agents are advisory: `.kiro/crew.md` states that no agent approves a cue, applies a change or publishes an export.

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
| validate-vtt | `.kiro/hooks/validate-vtt.kiro.hook` | Done | f05f464, 8fb0efd (script: `npm run validate:vtt`) |
| video-without-descriptions-lint | `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | Done | f2bbb7d, f3aa35d (script: `npm run usher:lint`) |
| integrate-new-agent | `.kiro/hooks/integrate-new-agent.kiro.hook` | In progress | Not committed yet |
| Hook files parse test (script run, not a hook run) | `scripts/check-hooks.test.ts` | Done | 7f305e4, `evidence/runs/2026-11-12-hooks-parse-test.md` |
| Redacted hook run logs | `evidence/hooks/` | Planned | |

The `integrate-new-agent` row is In progress because the file is added but not committed. It is the one builder hook; the other ten are checks. No hook run is recorded for any of them.
Hook files are configuration. The parse test is an example-based test that checks the files are valid. It does not run a hook. A hook run log from inside Kiro is the only proof that a hook fired, and none is recorded yet. No Kiro agent or Crew output is recorded either. The Proof cells for hooks hold the commit that added or changed the file. How to record a hook run: `evidence/HOW-TO-RECORD.md`.

## 4. Spec-driven development

*How was the spec structured, and how did it compare with vibe coding?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Umbrella requirements | `.kiro/specs/ghost-narrator/requirements.md` | Done | eddef03 |
| Umbrella design | `.kiro/specs/ghost-narrator/design.md` | Done | e120a85 |
| Umbrella tasks | `.kiro/specs/ghost-narrator/tasks.md` | Done | 42ad729 |
| Traceability matrix | `.kiro/specs/ghost-narrator/traceability.md` | In progress | 29d527d |
| Focused specs | `.kiro/specs/projectionist-core/`, `booth-studio/`, `usher-cli/`, `projectionist-mcp/` | Done | 50b6dbb, e2c0102, 8917e51, d66748b |
| Spec checks (REQ ids, tasks, traceability, data contracts) | `scripts/check-specs.mjs`, `scripts/check-specs.test.ts` | Done | 10101a8, `evidence/runs/2026-11-12-spec-check.md`, `evidence/runs/2026-11-12-test.md` |
| Spec gap audit | `.kiro/specs/SPEC_AUDIT.md` | Done | Owner-maintained file |
| Spec drift resolved | `.kiro/specs/ghost-narrator/design.md` section 3 | Done | Closed 2026-11-18; `npm run spec:check` passes |
| Comparison with vibe coding | This file, after the build | Planned | |

The traceability matrix is In progress because some rows are not yet built. The contract checks in `scripts/check-specs.test.ts` are example-based tests, not property tests. Script runs of `npm run spec:check` and `npm run links:check` are recorded in `evidence/runs/`. They are not Kiro runs. The comparison needs real build experience, so it stays Planned.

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
| Projectionist server entry (enabled) | `.kiro/settings/mcp.json` | Done | a0c1a9c, c5b53f1 |
| Projectionist server code | `mcp/projectionist/` | Done | c59b23a, d1eb9a2, 48b77fb |
| Tool: detect_shots | `mcp/projectionist/src/` | Done | 2d214c0 |
| Tool: detect_speech | `mcp/projectionist/src/` | Done | eec27d5 |
| Tool: extract_frames | `mcp/projectionist/src/` | Done | 13384cc |
| Tool: read_title_cards (optional OCR) | `mcp/projectionist/src/` | Done | f5db0d4 |
| Session proof of tool use | `evidence/mcp/` | Planned | |

The server starts over stdio in a test (d1eb9a2). The entry is enabled in `.kiro/settings/mcp.json` (c5b53f1). No real clip has run through the tools, because ffmpeg and ffprobe are not installed in the build environment, so there is no session record of tool use.

## 7. Property-based testing

*Did it catch issues unit tests missed?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Ten properties defined | `.kiro/specs/ghost-narrator/design.md` section 7 | Done | e120a85 |
| fast-check installed | `package.json` | Done | 157ef46 |
| Property tests for core | `core/test/properties.test.ts` | Done | ff68480, e05b939. P4 passes as a normal property; the speech-span regression case is kept (ADR 0014) |
| Seeds and failures found | `evidence/pbt/` | Done | `evidence/pbt/2026-11-12-p4-greedy-counterexample.md` (seed and shrunk case of the failure) |
| Fix for the failure | `core/src/scheduler.ts` | Done | ff68480 (exact dynamic program, algorithm 2) |
| Timing and seed records for the fix | `evidence/pbt/2026-11-13-algorithm2-timing-and-p4.md` | Done | cbeed53 |

Property tests for core ran from a shell with vitest and fast-check, not from a Kiro hook. The property run found that P4 fails for the greedy scheduler. The fix is algorithm 2, recorded in `docs/adr/0014-scheduler-algorithm.md`. Under algorithm 2 the original per-cue wording of P4 still fails, so REQ-SCH-011 was amended to the count property on 2026-11-21; P4 now passes as a normal test and the speech-span set change is a hand-written regression case (ADR 0014). No record shows that Kiro itself caught the failure.

## 8. Kiro powers

*Which powers and third-party integrations were used?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Usher Kiro Power | `apps/usher/power/POWER.md` and `apps/usher/power/steering/` | Done | 1b6e980 |
| Powers used while building | This file, from the maintainer's records | Planned | |

Usher is owned by task T-023. The power file exists, but its use in a Kiro session is not recorded.

## Related files

- Official questions: `kiroween.md`
- Task list: `.kiro/specs/ghost-narrator/tasks.md` (T-035, T-037)
- Evidence rules: `evidence/README.md`

---

Last updated: 2026-11-13. Proof was checked against commit f31959e and the script runs in `evidence/runs/` and `evidence/pbt/`.

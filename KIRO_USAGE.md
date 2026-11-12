# How Kiro is used in Ghost Narrator

**Hackathon:** Kiroween 2026. Category: Decision pending, owner T-036.
**Status:** Pre-alpha. This file is the working structure of the write-up, answering the official questions in `kiroween.md`. It is filled in as work is done. Owner: task T-035.

## How to read the tables

- **Status** is one of Planned, In progress, Done. Done means the artifact file is committed. It does not mean a tool ran or that the result was good.
- **Proof** is left empty on purpose. The maintainer fills it with a commit SHA or an evidence path after checking it.
- Claims about what Kiro did in a session need a session record in `evidence/`. Without one, the claim is not made.
- No finding, date or contribution is attributed to a tool unless a record exists.

## 1. Kiro IDE, CLI, Web, Crew

*Which Kiro apps were used, and how did they differ?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Kiro IDE session records | `evidence/kiro-ide/` | Planned | |
| Kiro CLI session records | `evidence/kiro-cli/` | Planned | |
| Kiro Web session records | `evidence/kiro-web/` | Planned | |
| Kiro Crew workflow definition | `.kiro/crew.md` | Done | |
| Kiro Crew run outputs | `evidence/crew/` | Planned | |
| Comparison of the apps | This file, after real use | Planned | |

No claim about which app did what is made until the maintainer supplies records. Write the comparison from actual use only.

## 2. Custom agents

*Which agents were created, in which Kiro app, and what did they change?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| describer-critic | `.kiro/agents/describer-critic.md` | Done | |
| continuity-keeper | `.kiro/agents/continuity-keeper.md` | Done | |
| timing-auditor | `.kiro/agents/timing-auditor.md` | Done | |
| accessibility-reviewer | `.kiro/agents/accessibility-reviewer.md` | Done | |
| security-reviewer | `.kiro/agents/security-reviewer.md` | Done | |
| test-engineer | `.kiro/agents/test-engineer.md` | Done | |
| Agent run outputs | `evidence/<agent>/` | Planned | |

Done means the prompt file is committed. It does not mean the agent has run. Run outputs are Planned (task T-037).

## 3. Agent hooks

*Which workflows were automated, and how did that help?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| style-check | `.kiro/hooks/style-check.kiro.hook` | Done | |
| typecheck | `.kiro/hooks/typecheck.kiro.hook` | Done | |
| pbt-on-core-change | `.kiro/hooks/pbt-on-core-change.kiro.hook` | Done | |
| a11y-on-ui-change | `.kiro/hooks/a11y-on-ui-change.kiro.hook` | Done | |
| kiro-ignore-guard | `.kiro/hooks/kiro-ignore-guard.kiro.hook` | Done | |
| prompt-injection-review | `.kiro/hooks/prompt-injection-review.kiro.hook` | Done | |
| spec-integrity | `.kiro/hooks/spec-integrity.kiro.hook` | Done | |
| link-check | `.kiro/hooks/link-check.kiro.hook` | Done | |
| validate-vtt (needs PC-T04) | `.kiro/hooks/validate-vtt.kiro.hook` | In progress | |
| video-without-descriptions-lint (needs UC-T03) | `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | In progress | |
| Redacted hook run logs | `evidence/hooks/` | Planned | |

Hook files are configuration. A hook run log is the only proof that a hook fired. Two hooks are placeholders until their scripts exist.

## 4. Spec-driven development

*How was the spec structured, and how did it compare with vibe coding?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Umbrella requirements | `.kiro/specs/ghost-narrator/requirements.md` | Done | |
| Umbrella design | `.kiro/specs/ghost-narrator/design.md` | Done | |
| Umbrella tasks | `.kiro/specs/ghost-narrator/tasks.md` | Done | |
| Traceability matrix | `.kiro/specs/ghost-narrator/traceability.md` | In progress | |
| Focused specs | `.kiro/specs/projectionist-core/`, `booth-studio/`, `usher-cli/`, `projectionist-mcp/` | Done | |
| Comparison with vibe coding | This file, after the build | Planned | |

The traceability matrix is In progress because every row is Not started until code exists. The comparison needs real build experience.

## 5. Steering docs

*Which steering strategy made the biggest difference?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Product | `.kiro/steering/product.md` | Done | |
| Honesty | `.kiro/steering/honesty.md` | Done | |
| Writing style (no em dashes) | `.kiro/steering/writing-style.md` | Done | |
| Accessibility | `.kiro/steering/accessibility.md` | Done | |
| Security | `.kiro/steering/security.md` | Done | |
| Frontend, AWS, timing, testing, git workflow, description guidelines | `.kiro/steering/` | Done | |
| Which one helped most | This file, after the build | Planned | |

The style rules are also enforced by `scripts/check-style.mjs`, so the rule does not depend on the model remembering it.

## 6. MCP

*How did extending Kiro help?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Context7 docs server entry | `.kiro/settings/mcp.json` | Done | |
| Projectionist server entry (disabled) | `.kiro/settings/mcp.json` | In progress | |
| Projectionist server code | `mcp/projectionist/` | Planned | |
| Tools: detect_shots, detect_speech, extract_frames, read_title_cards | `.kiro/specs/projectionist-mcp/` | Planned | |
| Session proof of tool use | `evidence/mcp/` | Planned | |

The server is a scaffold. The entry stays disabled until the tools exist (task T-024).

## 7. Property-based testing

*Did it catch issues unit tests missed?*

| Item | Artifact path | Status | Proof |
|---|---|---|---|
| Ten properties defined | `.kiro/specs/ghost-narrator/design.md` section 7 | Done | |
| fast-check installed | `package.json` | Done | |
| Property tests for core | `core/` | Planned | |
| Seeds and fixes for failures found | `evidence/pbt/` | Planned | |

Whether PBT caught anything is unknown until the tests run. Do not write a catch that did not happen.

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

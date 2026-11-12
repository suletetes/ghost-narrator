# Audit 2026

Aggressive audit and UI specification for Ghost Narrator. The audit files are documents. A later fix pass on this branch changed specs, code and tests; the status of every finding is in [`02-findings.md`](02-findings.md), section 3a. Date of the audit: 2026-11-12. Branch: `audit/aggressive-audit-and-ui-spec`.

## Files

| Part | File | Topic |
|---|---|---|
| 00 | [`00-confirmation-and-inventory.md`](00-confirmation-and-inventory.md) | Clone proof, skills actually read, spec-to-reality mapping, file inventory, baseline checks |
| 01 | [`01-executive-summary.md`](01-executive-summary.md) | Health verdict, severity counts, top eight hackathon risks, strengths, demo readiness |
| 02 | [`02-findings.md`](02-findings.md) | Gap findings register GAP-001 to GAP-056, ordered by severity, with hunt coverage and a state matrix |
| 03 | [`03-cross-platform-consistency.md`](03-cross-platform-consistency.md) | Surface matrix for Booth, CLI, MCP, worker, infra and the absent mobile surface, terminology table, token drift table |
| 04 | [`04-ui-design-spec.md`](04-ui-design-spec.md) | UI design specification index: direction, fidelity statement, Stitch weaknesses, decisions ledger, gap cross-reference, mobile treatment, limits |
| 04a | [`04a-ui-tokens.md`](04a-ui-tokens.md) | UI spec part A: logo and icon rules, color roles with computed contrast, type, spacing, motion, focus, density, grid, dark mode |
| 04b | [`04b-ui-components.md`](04b-ui-components.md) | UI spec part B: every component with anatomy, variants, all states, responsive behavior, ARIA and keyboard |
| 04c | [`04c-ui-screens.md`](04c-ui-screens.md) | UI spec part C: information architecture, route table, launch screen, settings, every screen with six states, demo and judge path, responsive and mobile treatment |
| 04d | [`04d-ui-journeys-and-acceptance.md`](04d-ui-journeys-and-acceptance.md) | UI spec part D: fourteen journeys step by step, copy rules and microcopy, WCAG 2.2 AA matrix, banned anti-patterns, screen by screen acceptance checklist |
| 05 | [`05-remediation-plan.md`](05-remediation-plan.md) | Prioritized remediation plan with hours, dependencies, definitions of done, cut line, do not build list, fake it honestly list, and the placement of every GAP id |
| 06 | [`06-residual-risk.md`](06-residual-risk.md) | Residual risk, assumptions, what the audit did not verify, confidence levels |

## Map to the eight mandatory output sections

| Output section | Where it is |
|---|---|
| 1. Confirmation | [`00-confirmation-and-inventory.md`](00-confirmation-and-inventory.md), sections 1 and 2 |
| 2. Inventory | [`00-confirmation-and-inventory.md`](00-confirmation-and-inventory.md), sections 3 to 5 (spec-to-reality mapping, inventory, baseline) |
| 3. Executive summary | [`01-executive-summary.md`](01-executive-summary.md) |
| 4. Findings | [`02-findings.md`](02-findings.md) |
| 5. Cross-platform consistency | [`03-cross-platform-consistency.md`](03-cross-platform-consistency.md) |
| 6. UI design specification | [`04-ui-design-spec.md`](04-ui-design-spec.md) and parts [`04a`](04a-ui-tokens.md), [`04b`](04b-ui-components.md), [`04c`](04c-ui-screens.md), [`04d`](04d-ui-journeys-and-acceptance.md) |
| 7. Remediation | [`05-remediation-plan.md`](05-remediation-plan.md) |
| 8. Residual risk | [`06-residual-risk.md`](06-residual-risk.md) |

## Reading order

1. Start with the verdict in [`01-executive-summary.md`](01-executive-summary.md).
2. Read the plan in [`05-remediation-plan.md`](05-remediation-plan.md) for what to do and in what order.
3. Read [`06-residual-risk.md`](06-residual-risk.md) before quoting any number from the audit. It lists what was not verified.
4. Use [`02-findings.md`](02-findings.md) and the UI parts as reference.

## Honesty note

The audit ran no browser, no screen reader, no Kiro run and no external link fetch. No Stitch export exists. See [`06-residual-risk.md`](06-residual-risk.md), section 3.

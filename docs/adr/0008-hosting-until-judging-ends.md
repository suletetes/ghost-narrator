# ADR 0008: Keep the app online until 2027-01-29

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** REQ-CST-006

## Context

The Kiroween rules require a working app. The judging period in `kiroween.md` runs from 2026-12-16 to 2027-01-29. The project owner's plan is to keep the app online and free to use until that date, since judges may open it at any point in the period.

## Decision

Plan the deployment so it can run unattended and cheaply until 2027-01-29: AWS Budgets alarms at $25 and $50, cache by image hash, a cheap model for public use, an invite code or daily cap on generation, and pre-processed clips for the judge path. Teardown happens after that date (see `docs/RUNBOOK.md`).

## Consequences

- Public generation is capped. Judges use pre-processed clips and do not need to wait for a model.
- Someone must watch the budget alarms through January.
- If credits run out, the cap is lowered before the site is turned off.
- Total spend is an assumption until measured (G6 in `docs/GATE.md`).

# ADR 0002: DynamoDB on-demand over Supabase

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** D-002; REQ-AUD-001, REQ-CST-001

## Context

The data is projects, shots, cues, decisions and an audit log. Access is by project id and by sort key, with no ad hoc joins. The backend already runs on AWS (S3, Lambda, Bedrock, Polly). The research in `docs/strategy/` listed Supabase as the database.

## Decision

Use DynamoDB in on-demand mode, behind a `ProjectRepository` interface. Supabase (Postgres) was the alternative.

## Consequences

- One cloud account and one IAM model for storage, compute and data. No second vendor key.
- On-demand billing suits low, bursty traffic. Check the DynamoDB pricing page before quoting numbers.
- No relational queries. Anything that needs them is done in application code.
- The repository interface keeps the choice reversible. An in-memory implementation is used in tests.
- Row-level security is not available. Authorization is checked in API routes (see `docs/SECURITY-MODEL.md`).

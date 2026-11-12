# ADR 0003: Web on Vercel, backend on AWS

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** D-003; REQ-SEC-001, REQ-CST-006

## Context

The studio is a Next.js app. The pipeline needs ffmpeg, a vision model, speech synthesis and object storage. The maintainer chose Vercel for the frontend and AWS for the backend.

## Decision

Host the Booth on Vercel. Run the worker, storage, data and model calls on AWS. The Booth reaches AWS through IAM roles with OIDC. No long-lived access keys are stored in the repository or in Vercel.

## Consequences

- Two platforms to monitor and two places to set environment variables (see `docs/RUNBOOK.md`).
- Vercel Hobby is free but non-commercial only. Vercel Pro is $20 per month. Both figures are Verified with sources in `docs/COST.md`.
- Cross-origin and header rules need checking on the deployed URL (task T-033).
- Nothing is deployed yet.

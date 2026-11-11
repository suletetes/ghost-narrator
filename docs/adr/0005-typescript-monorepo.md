# ADR 0005: TypeScript strict monorepo with npm workspaces

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** REQ-PRD-006

## Context

The product has a pure library, a web app, a CLI, a worker, an MCP server and infrastructure code. They share types and the scheduler.

## Decision

One repository, npm workspaces, TypeScript in strict mode on Node 22. Workspaces: `core`, `apps/booth`, `apps/usher`, `worker`, `mcp/projectionist`, `infra`. All extend `tsconfig.base.json`.

## Consequences

- One type definition for cues and gaps, used everywhere.
- One install and one `npm run typecheck` for the whole repository.
- Workspaces must keep dependency direction one way: `core` imports nothing from the others.
- A second Kiro Crew app (`night-projectionist`) is planned as a separate repository, not a workspace.

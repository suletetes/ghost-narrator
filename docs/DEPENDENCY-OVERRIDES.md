# Dependency overrides

## minimatch ^11.0.8 for every package that depends on it

- Where: `overrides` in the root `package.json`: `"minimatch": "^11.0.8"`. It replaced an earlier override that only covered `@typescript-eslint/typescript-estree`.
- Why: `npm audit` reports GHSA-g3hv-75wg-m249 (denial of service through glob pattern amplification) for minimatch `>= 7.0.0, < 11.0.1`. The patched version is 11.0.1. Eslint and `@eslint/config-array` also resolved a vulnerable copy. Before and after logs: `evidence/runs/2026-11-12-npm-audit-before.md`, `evidence/runs/2026-11-12-npm-audit-after.md`, `evidence/runs/2026-11-15-npm-audit-after-global-override.md`.
- Risk: some packages declare minimatch 10, so this forces a major version they were not released against. Evidence that it works is that `npm run lint` and `npm test` pass. The root requires Node 22 or newer, which satisfies minimatch 11 (`20 || >=22`).
- Removal condition: delete the override when every consumer declares a minimatch range that includes a patched version, then run `npm install`, `npm audit`, `npm run lint` and `npm test`.

## Resolved: minimatch bundled inside aws-cdk-lib

- What: `aws-cdk-lib` used to ship a vulnerable minimatch copy inside its package. A root override cannot replace a bundled dependency.
- Fix (2026-11-21): `aws-cdk-lib` was bumped from 2.277.0 to 2.278.0, which bundles a patched minimatch. `npm audit` now reports 0 vulnerabilities. The root override above is still needed for non-bundled consumers that declare minimatch 10.
- Gate: CI runs `npm audit --omit=dev --audit-level=high`. Re-run `npm audit` whenever dependencies change.

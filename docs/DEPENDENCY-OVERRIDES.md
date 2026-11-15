# Dependency overrides

## minimatch ^11.0.8 for every package that depends on it

- Where: `overrides` in the root `package.json`: `"minimatch": "^11.0.8"`. It replaced an earlier override that only covered `@typescript-eslint/typescript-estree`.
- Why: `npm audit` reports GHSA-g3hv-75wg-m249 (denial of service through glob pattern amplification) for minimatch `>= 7.0.0, < 11.0.1`. The patched version is 11.0.1. Eslint and `@eslint/config-array` also resolved a vulnerable copy. Before and after logs: `evidence/runs/2026-11-12-npm-audit-before.md`, `evidence/runs/2026-11-12-npm-audit-after.md`, `evidence/runs/2026-11-15-npm-audit-after-global-override.md`.
- Risk: some packages declare minimatch 10, so this forces a major version they were not released against. Evidence that it works is that `npm run lint` and `npm test` pass. The root requires Node 22 or newer, which satisfies minimatch 11 (`20 || >=22`).
- Removal condition: delete the override when every consumer declares a minimatch range that includes a patched version, then run `npm install`, `npm audit`, `npm run lint` and `npm test`.

## Accepted exception: minimatch bundled inside aws-cdk-lib

- What: `aws-cdk-lib` ships its own copy of minimatch inside its package (`node_modules/aws-cdk-lib/node_modules/minimatch`, version 10.2.6 on 2026-11-15). An override cannot replace a bundled dependency.
- Exposure: the pattern must be attacker controlled for the advisory to apply. CDK reads patterns written by the developer at synth time. No deployed code path passes user input to it. `aws-cdk-lib` is used only by `infra` at synth time.
- Why not fixed: `npm audit fix --force` offers `aws-cdk-lib@2.239.0`, which is older than the pinned 2.277.0. Downgrading CDK to remove a synth-time advisory is not a fix.
- Removal condition: a CDK release that bundles minimatch 11.0.1 or newer. Dependabot opens the pull request. Re-run `npm audit` then.
- Gate: CI runs `npm audit --omit=dev --audit-level=high`, so a high or critical advisory fails the build and this moderate one does not.

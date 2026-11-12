# Dependency overrides

## minimatch ^11.0.8 under @typescript-eslint/typescript-estree

- Where: `overrides` in the root `package.json`.
- Why: `npm audit` reported minimatch advisory GHSA-g3hv-75wg-m249 in the version that `@typescript-eslint/typescript-estree` resolves. The override moves it to 11.0.8. Before and after logs: `evidence/runs/2026-11-12-npm-audit-before.md` and `evidence/runs/2026-11-12-npm-audit-after.md`.
- Risk: `typescript-estree` declares `^10.2.2`, so this forces a major version it was not released against. Evidence that it works is that `npm run lint` and `npm test` pass. The root requires Node 22 or newer, which satisfies minimatch 11 (`20 || >=22`).
- Removal condition: delete the override when a typescript-eslint release declares a minimatch range that includes a patched version, then run `npm install`, `npm audit`, `npm run lint` and `npm test`.

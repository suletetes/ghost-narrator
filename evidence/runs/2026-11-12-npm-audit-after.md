# npm audit after remediation

| Field | Value |
|---|---|
| Command | `npm audit` |
| Git SHA | cc4c6ac plus the uncommitted dependency upgrade (committed in the next commit) |
| Node | v22.23.4 |
| npm | 11.4.2 |
| Run at (UTC) | 2026-11-12 01:21 |
| Exit code | 0 |

Changes: vitest 5.1.0, vite 7.3.8 (peer of vitest 5, resolves esbuild 0.28.2), typescript-eslint 8.72.2 with an npm override pinning minimatch ^11.0.8 under @typescript-eslint/typescript-estree. After the change `npm test` (227 tests), typecheck, lint and format:check pass. No config or test edits were needed for the vitest bump itself; the later `fetch` global in `eslint.config.mjs` was added separately for the price retrieval script.

## Output

```text
found 0 vulnerabilities
```

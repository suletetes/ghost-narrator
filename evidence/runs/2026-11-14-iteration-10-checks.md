# Script runs: full check list at 1025147

These are script runs typed in a shell. They are not Kiro hook runs.

| Field | Value |
|---|---|
| Git SHA (HEAD when run, code unchanged after the run except this evidence) | 1025147 |
| Node | v22.23.4 |
| Run at (UTC) | 2026-11-14 09:18 to 09:24 |
| Working tree | Clean except the files this run wrote under evidence/ |

## Results

| Command | Exit code | Last output lines |
|---|---|---|
| `npm run typecheck` | 0 | `@ghost-narrator/infra` typecheck: `tsc --noEmit -p tsconfig.json` |
| `npm run lint` | 0 | `eslint .` (no findings) |
| `npm test` | 0 | Test Files 96 passed, 1 skipped (97). Tests 1231 passed, 1 expected fail (P4), 5 skipped (1237) |
| `npm run style:check` | 0 | `style:check passed.` |
| `npm run kiro:check` | 0 | `kiro:check passed.` |
| `npm run spec:check` | 1 | `spec:check found 2 problem(s)`: design.md section 3 `ReadAloud` and `UnplacedReason` differ from `core/src/index.ts`. Owner item OG-1, not fixed here |
| `npm run links:check` | 0 | `links:check passed (147 files, 195 external links not fetched).` |
| `npm run ui:contrast` | 0 | `68 pairs checked, 0 failing, 0 structural problems` |
| `npm run tokens:check` | 0 | `tokens:check: apps/booth/app/tokens.css matches ghost-narrator-ui/tokens.css` |
| `npm run format:check` | 0 | `All matched files use Prettier code style!` |
| `npm --workspace @ghost-narrator/booth run build` | 0 | Routes listed, `ƒ Proxy (Middleware)` |
| `npm --workspace @ghost-narrator/projectionist run build` | 0 | `dist/index.js  2.5mb`, `Done in 80ms` |
| `FC_NUM_RUNS=10000 FC_SEED=20261113 npm run test:props` | 0 | 6 passed, 8 skipped. Log: `evidence/pbt/2026-11-14-test-props-10000-1025147.log` |
| `cd apps/booth && npx playwright test e2e` | 0 | 20 passed. Recorded in commit a5e85d9 |

Command lines for the gates above are in `package.json`. The Booth build output (`.next`) and the Projectionist `dist/` are gitignored and were not committed.

## Notes

- The vitest count rose from 1228 passed (recorded at 264dd98) to 1231 passed because `apps/booth/test/landing-status.test.tsx` adds three tests.
- `spec:check` exit 1 is the only failing command in this run. It is the drift recorded as OG-1 in the review, and the fix for it is an owner decision on the specs.

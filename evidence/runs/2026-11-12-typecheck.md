# Script run: npm run typecheck

This is a script run in a shell. It is not a Kiro hook run.

| Field | Value |
|---|---|
| Command | `npm run typecheck` |
| Git SHA (HEAD when run, clean tree) | a4b5e54 |
| Node | v22.23.4 |
| npm | 11.4.2 |
| Run at (UTC) | 2026-11-12 01:26 |
| Exit code | 0 |

## Output

```text

> ghost-narrator@0.1.0 typecheck
> npm run typecheck --workspaces --if-present


> @ghost-narrator/core@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json


> @ghost-narrator/booth@0.1.0 typecheck
> next typegen && tsc --noEmit -p tsconfig.json

Generating route types...
✓ Types generated successfully

> @ghost-narrator/usher@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json


> @ghost-narrator/worker@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json


> @ghost-narrator/projectionist@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json


> @ghost-narrator/infra@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json
```

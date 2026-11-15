# Kiro CLI session record: full system audit

Date (UTC): 2026-11-15, started about 16:40.
Kiro app: Kiro CLI, session `sess_bd55ecb3-3f37-4a55-aaee-7ca8543f71f2`. Model: Auto (chosen by the server, exact model not shown to the session).
Base commit: f14bca7 on `main`. Work branch: `audit/full-system-audit`.
Skill loaded: `senior-prompt-engineer` (the user named it in the request). The skill's scripts were not run. The audit did not need prompt token counts.
Hooks: none fired. This was a CLI session and no `.kiro/hooks` file was triggered. No hook run is claimed.
Workflow launch setting for the session: "When asked". The user did not ask for a workflow, so no workflow ran. All work was done in the session.

## What the session ran

Node 22.20.0 was put first on PATH for each command (the machine default is 20.18.0, which the repository does not support).

| Command | Result before fixes | Result after fixes |
|---|---|---|
| `npm ci` | 347 packages added, 4 moderate advisories reported | same |
| `npm run typecheck` | exit 0 | exit 0 |
| `npx vitest --run` | 1385 tests: 1266 passed, 73 failed, 46 skipped | 1385 tests: 1370 passed, 1 failed, 14 skipped, then 0 failed after the MCP server was built |
| `npm run spec:check` | exit 1, 4 problems | exit 0 |
| `npm run format:check`, `lint`, `tokens:check`, `ui:contrast`, `links:check`, `kiro:check`, `usher:lint` | `tokens:check` failed (CRLF). The others exit 0 | all exit 0 |
| `npm run style:check` | exit 1, one violation in untracked `note.txt` line 74 | same. The file is the owner's scratch file and was not changed |
| `npm run test:props` | exit 1 on Windows, `'FC_NUM_RUNS' is not recognized` | exit 0, 6 passed and 8 skipped in 22.9 s |
| `npm run build -w apps/booth` | exit 0, 25 routes | not re-run |
| `npx playwright test` in `apps/booth` | 16 of 20 failed, browser not installed | 20 passed in 9.2 s after `npx playwright install chromium` |
| `npm audit` | 4 moderate | same |

Skipped on purpose: the Docker image build (the daemon was not confirmed running and `FFMPEG_IMAGE` is an owner value), any AWS call, any model call, any Polly call. The worker bundle step was checked with esbuild only.

The full list of findings is in `docs/AUDIT-2026-11-15.md`.

## Follow-up in the same session

The owner approved a ten task plan for the open items. Work ran on the same branch with direct commands, no workflow. The results are in `docs/AUDIT-2026-11-15.md` (follow-up table). One decision was reversed during the work: `engine-strict=true` was added and then removed, because it blocked installs on Node 22.20.0 through a dependency's engines field. ffmpeg 9.0.2 (gyan.dev essentials build) was downloaded to the temp folder, outside the repository, to run the real-clip tests. No AWS call was made.

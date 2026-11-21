# Traceability: Ghost Narrator

**Version:** 0.2
**Status:** Pre-alpha. The Status column is written by `node scripts/report-task-status.mjs --write` from the files on disk. Built means every planned code and test file exists and some file cites a requirement id of the row. Path check needed means something exists or is cited, but a planned file is missing, so the planned path changed or the file was not written. Not started means nothing was found. `scripts/report-task-status.test.ts` covers the classifier, so run `node scripts/report-task-status.mjs --write` after adding or moving a planned file. The script does not run tests. Whether the tests pass is the result of `npm test`. Counts on 2026-11-19, from `node scripts/report-task-status.mjs`: Path check needed 50, Built 62, Not started 2.
**Rule:** Every REQ id in `requirements.md` has at least one row here. A task named in a row lists that REQ id in its own REQ line (`npm run spec:check` enforces this).

Task ids: `T-` are umbrella tasks in `tasks.md`. `PC-`, `BS-`, `UC-`, `PM-` are tasks in `projectionist-core`, `booth-studio`, `usher-cli` and `projectionist-mcp`.

| REQ ids | Tasks | Planned code | Planned test | Status |
|---|---|---|---|---|
| REQ-PRD-001, REQ-PRD-007 | T-014, T-022 | `apps/booth/app/app/[projectId]/page.tsx` | `apps/booth/e2e/flow.spec.ts` | Path check needed |
| REQ-PRD-002, REQ-PRD-008, REQ-PRD-004, REQ-PRD-005, REQ-PRD-006, REQ-PRD-009 | BS-T15, T-036 | `apps/booth/app/page.tsx`, `README.md` | `scripts/check-style.test.ts` plus copy review | Built |
| REQ-PRD-003 | PC-T08 | `core/src/export.ts` | `core/test/properties.test.ts` (P9) | Path check needed |
| REQ-ING-001, REQ-ING-007, REQ-ING-003, REQ-ING-004, REQ-ING-008 | BS-T05, PC-T11 | `apps/booth/app/api/projects/route.ts`, `worker/src/handler.ts` | `apps/booth/test/projects.test.ts`, `worker/test/handler.test.ts` | Built |
| REQ-ING-002 | PC-T10 | `worker/src/ffmpeg/probe.ts` | `worker/test/probe.test.ts` | Path check needed |
| REQ-ING-005 | T-026, BS-T13 | `published/CATALOG.json` | `apps/booth/test/demo.test.tsx` | Path check needed |
| REQ-ING-006, REQ-SEC-003, REQ-SEC-013, REQ-SEC-004, REQ-SEC-014 | T-031, BS-T02 | `apps/booth/lib/drafter/bedrock.ts` | `apps/booth/test/injection.test.ts` | Path check needed |
| REQ-SHT-001, REQ-SHT-006, REQ-SHT-007 | PC-T10, PM-T03 | `worker/src/ffmpeg/scenes.ts` | `worker/test/scenes.test.ts` | Path check needed |
| REQ-SHT-002, REQ-SHT-003, REQ-SHT-005 | PC-T09, PM-T03 | `core/src/shots.ts` | `core/test/shots.test.ts` | Built |
| REQ-SHT-004 | PC-T11, PM-T05 | `worker/src/ffmpeg/keyframes.ts` | `worker/test/keyframes.test.ts` | Path check needed |
| REQ-TIT-001 | PC-T10, PM-T06, T-015 | `worker/src/ffmpeg/black.ts` | `worker/test/black.test.ts` | Path check needed |
| REQ-TIT-002, REQ-TIT-007, REQ-TIT-011 | PM-T06, T-015, T-021 | `apps/booth/lib/drafter/bedrock.ts` (`readCard`) | `apps/booth/test/readcard.test.ts` | Path check needed |
| REQ-TIT-003 | PC-T03 | `core/src/gaps.ts` | `core/test/gaps.test.ts` | Built |
| REQ-TIT-004, REQ-TIT-006, REQ-TIT-009, REQ-TIT-010 | PC-T09 | `core/src/titlecards.ts` | `core/test/titlecards.test.ts` | Built |
| REQ-TIT-008 | PC-T09, T-021 | `core/src/titlecards.ts`, `core/src/index.ts` (`ReadAloud.flagged`) | `core/test/titlecards.test.ts` | Built |
| REQ-TIT-005 | PC-T01, PC-T07 | `core/src/index.ts` (`Cue.source`) | `core/test/lifecycle.test.ts` | Built |
| REQ-TIT-012 | T-021 | `apps/booth/lib/drafter/bedrock.ts` (`readCard` error path) | `apps/booth/test/readcard-errors.test.ts` | Path check needed |
| REQ-SPC-001, REQ-SPC-002, REQ-SPC-007 | PC-T10, PM-T04 | `worker/src/ffmpeg/silence.ts` | `worker/test/silence.test.ts` | Path check needed |
| REQ-SPC-003, REQ-SPC-004 | PC-T03, PM-T04 | `core/src/gaps.ts` | `core/test/gaps.test.ts` | Built |
| REQ-SPC-005, REQ-SPC-006 | PC-T12, BS-T09 | `core/src/speech.ts`, `apps/booth/components/timeline/SpeechEditor.tsx` | `core/test/speech.test.ts` | Path check needed |
| REQ-DRF-001, REQ-DRF-002, REQ-DRF-010, REQ-DRF-005 | T-021 | `apps/booth/lib/drafter/bedrock.ts` | `apps/booth/test/drafter.test.ts` | Path check needed |
| REQ-DRF-015, REQ-DRF-016, REQ-DRF-017 | T-021 | `apps/booth/lib/drafter/prompt.ts` | `apps/booth/test/prompt.test.ts` | Path check needed |
| REQ-DRF-003 | T-013, T-021 | `apps/booth/lib/drafter/bedrock.ts` | `apps/booth/test/drafter-config.test.ts` | Path check needed |
| REQ-DRF-004, REQ-DRF-011 | T-021 | `apps/booth/lib/drafter/cache.ts` | `apps/booth/test/cache.test.ts` | Path check needed |
| REQ-DRF-006, REQ-DRF-007, REQ-DRF-012, REQ-DRF-013, REQ-DRF-018, REQ-CRT-004 | T-021 | `apps/booth/lib/drafter/validate.ts` | `apps/booth/test/drafter-errors.test.ts` | Path check needed |
| REQ-DRF-008, REQ-DRF-009, REQ-DRF-014 | T-021, T-031 | `apps/booth/lib/drafter/prompt.ts` | `apps/booth/test/prompt.test.ts` | Not started |
| REQ-CRT-001, REQ-CRT-002, REQ-CRT-005, REQ-CRT-003, REQ-CRT-006, REQ-CRT-007 | T-021, BS-T09 | `apps/booth/lib/critic/critic.ts` | `apps/booth/test/critic.test.ts` | Path check needed |
| REQ-SCH-001, REQ-SCH-015 | T-021 | `apps/booth/lib/measure/polly.ts` | `apps/booth/test/measure.test.ts` | Path check needed |
| REQ-SCH-002, REQ-SCH-016 | PC-T05 | `core/src/scheduler.ts` | `core/test/properties.test.ts` (P1) | Built |
| REQ-SCH-003, REQ-SCH-005 | PC-T05 | `core/src/scheduler.ts` | `core/test/properties.test.ts` (P2) | Built |
| REQ-SCH-004 | PC-T05 | `core/src/scheduler.ts` | `core/test/properties.test.ts` (P3) | Built |
| REQ-SCH-006 | PC-T05 | `core/src/scheduler.ts` | `core/test/properties.test.ts` (P5) | Built |
| REQ-SCH-007, REQ-SCH-013, REQ-SCH-018 | PC-T05, BS-T09 | `core/src/scheduler.ts` | `core/test/scheduler.test.ts` | Built |
| REQ-SCH-019 | PC-T05 | `core/src/scheduler.ts` | `core/test/scheduler.test.ts` | Path check needed |
| REQ-SCH-008, REQ-SCH-017, REQ-SCH-009 | PC-T06 | `core/src/pauses.ts` | `core/test/properties.test.ts` (P6) | Built |
| REQ-SCH-020, REQ-SCH-021 | PC-T06 | `core/src/pauses.ts` | `core/test/pauses.test.ts` | Built |
| REQ-SCH-010 | PC-T05, PC-T08 | `core/src/scheduler.ts` | `core/test/properties.test.ts` (P9) | Built |
| REQ-SCH-011 | PC-T05 | `core/src/scheduler.ts` | `core/test/properties.test.ts` (P4 count property and hand-written speech-span-removal case), see Assumption A-01 | Built |
| REQ-SCH-012 | PC-T05 | `core/src/scheduler.ts` | `core/test/properties.test.ts` (P8) | Built |
| REQ-SCH-014 | PC-T01, PC-T03, PC-T05 | `core/src/result.ts`, `core/src/scheduler.ts` | `core/test/scheduler.test.ts` | Built |
| REQ-REV-001, REQ-REV-002, REQ-REV-003, REQ-REV-010, REQ-REV-011 | PC-T07, BS-T08 | `core/src/lifecycle.ts` | `core/test/lifecycle.test.ts` | Built |
| REQ-REV-014, REQ-REV-015, REQ-REV-016 | PC-T07, BS-T08 | `core/src/lifecycle.ts` | `core/test/lifecycle.test.ts` | Built |
| REQ-REV-017, REQ-REV-018 | PC-T07, BS-T08 | `core/src/lifecycle.ts` | `core/test/lifecycle.test.ts` | Built |
| REQ-REV-004, REQ-REV-005, REQ-REV-009, REQ-REV-013 | PC-T07, BS-T08 | `core/src/lifecycle.ts` | `core/test/lifecycle.test.ts` | Built |
| REQ-REV-006, REQ-REV-008, REQ-REV-012 | BS-T08 | `apps/booth/components/cues/ReviewPanel.tsx` | `apps/booth/test/cues.test.tsx` | Built |
| REQ-REV-007, REQ-EXP-003, REQ-EXP-009 | PC-T08, BS-T11 | `core/src/export.ts` | `core/test/export.test.ts` | Built |
| REQ-EXP-001, REQ-EXP-004 | PC-T04, PC-T08 | `core/src/webvtt/serialize.ts`, `core/src/export.ts` | `core/test/properties.test.ts` (P9, P10) | Built |
| REQ-EXP-002, REQ-EXP-008 | PC-T04 | `core/src/webvtt/parse.ts` | `core/test/properties.test.ts` (P7) | Built |
| REQ-EXP-010 | PC-T04 | `core/src/webvtt/serialize.ts` | `core/test/webvtt.test.ts` | Built |
| REQ-EXP-005 | PC-T04, PC-T08, BS-T10 | `core/src/export.ts`, `apps/booth/components/player/` | `core/test/export.test.ts` | Built |
| REQ-EXP-011 | PC-T08, BS-T11 | `core/src/export.ts`, `apps/booth/app/api/projects/[id]/export/route.ts` | `core/test/export.test.ts` | Built |
| REQ-EXP-006 | BS-T11 | `apps/booth/app/api/projects/[id]/export/route.ts` | `apps/booth/test/export.test.ts` | Built |
| REQ-EXP-007 | BS-T11, UC-T03 | `apps/booth/app/app/[projectId]/export/page.tsx` | `apps/booth/test/export.test.ts` | Built |
| REQ-AUD-001, REQ-AUD-002 | PC-T07, BS-T03, BS-T12 | `apps/booth/lib/repository/dynamo.ts` | `apps/booth/test/repository.test.ts` | Built |
| REQ-AUD-001 | BS-T17 | `apps/booth/lib/repository/dynamo.ts` | `apps/booth/test/settings.test.tsx` | Path check needed |
| REQ-AUD-003 | T-021, T-037 | `apps/booth/lib/drafter/bedrock.ts` | `apps/booth/test/drafter.test.ts` | Path check needed |
| REQ-AUD-004, REQ-AUD-005 | BS-T12, T-031 | `apps/booth/app/app/[projectId]/audit/page.tsx` | `apps/booth/test/audit.test.tsx` | Path check needed |
| REQ-AUD-006 | PC-T12, BS-T09 | `core/src/speech.ts`, `apps/booth/app/api/projects/[id]/speech/route.ts` | `core/test/speech.test.ts` | Built |
| REQ-A11Y-001, REQ-A11Y-002, REQ-A11Y-003 | BS-T07, BS-T14, T-032 | `apps/booth/components/timeline/*` | `apps/booth/e2e/keyboard.spec.ts` | Path check needed |
| REQ-A11Y-004, REQ-A11Y-006, REQ-A11Y-010 | BS-T01, BS-T14 | `apps/booth/app/globals.css` | `apps/booth/e2e/reflow.spec.ts` | Path check needed |
| REQ-A11Y-005 | BS-T07 | `apps/booth/components/timeline/TimelineList.tsx` | `apps/booth/test/timeline.test.tsx` | Built |
| REQ-A11Y-007 | BS-T06, BS-T09 | `apps/booth/components/progress/StageList.tsx` | `apps/booth/test/progress.test.tsx` | Built |
| REQ-A11Y-008, REQ-A11Y-011, REQ-A11Y-012 | BS-T14, T-032 | `apps/booth/e2e/*.spec.ts` | axe run recorded in `evidence/a11y/` in the REQ-A11Y-011 format | Built |
| REQ-A11Y-009 | BS-T11 | `apps/booth/components/player/*` | `apps/booth/test/player.test.tsx` | Built |
| REQ-A11Y-013 | BS-T01 | `apps/booth/app/globals.css` (`--gn-*` tokens) | `npm run ui:contrast` | Path check needed |
| REQ-A11Y-014, REQ-A11Y-015, REQ-A11Y-016 | BS-T08 | `apps/booth/components/ui/Dialog.tsx`, `apps/booth/components/cues/*` | `apps/booth/test/dialog.test.tsx`, `apps/booth/test/cues.test.tsx` | Path check needed |
| REQ-A11Y-017, REQ-A11Y-018 | BS-T14 | `apps/booth/components/settings/*` | `apps/booth/e2e/keyboard.spec.ts` | Path check needed |
| REQ-SEC-001, REQ-SEC-011, REQ-SEC-002, REQ-SEC-012 | T-013, T-025 | `infra/src/stacks/*.ts`, `.env.example` | secret scan in review (`evidence/security/`) | Path check needed |
| REQ-SEC-005, REQ-SEC-015 | BS-T02 | `apps/booth/lib/http.ts` | `apps/booth/test/http.test.ts` | Built |
| REQ-SEC-006 | BS-T05, T-025 | `apps/booth/app/api/projects/[id]/upload-url/route.ts` | `apps/booth/test/projects.test.ts` | Built |
| REQ-SEC-007, REQ-CST-005 | BS-T04 | `apps/booth/lib/gate.ts` | `apps/booth/test/gate.test.ts` | Built |
| REQ-SEC-026 | PC-T15, BS-T04 | `core/src/authz.ts`, `apps/booth/lib/gate.ts` | `core/test/authz.test.ts`, `apps/booth/test/gate.test.ts` | Built |
| REQ-SEC-008 | BS-T02, T-033 | `apps/booth/next.config.ts` | `apps/booth/test/headers.test.ts` plus deployed `curl -I` | Path check needed |
| REQ-SEC-009 | PC-T10, PM-T02 | `worker/src/ffmpeg/*.ts` | `worker/test/exec.test.ts` | Path check needed |
| REQ-SEC-017, REQ-SEC-018, REQ-SEC-021 | PC-T15, BS-T03 | `core/src/authz.ts`, `apps/booth/lib/session.ts` | `core/test/authz.test.ts`, `apps/booth/test/session.test.ts` | Built |
| REQ-SEC-019, REQ-SEC-020 | BS-T03, BS-T05 | `apps/booth/lib/session.ts`, `apps/booth/lib/repository/*.ts` | `apps/booth/test/session.test.ts`, `apps/booth/test/projects.test.ts` | Built |
| REQ-SEC-022 | PC-T15, BS-T03, BS-T05 | `core/src/authz.ts`, `apps/booth/lib/session.ts` | `core/test/authz.test.ts`, `apps/booth/test/projects.test.ts` | Path check needed |
| REQ-SEC-025 | BS-T03 | `apps/booth/lib/session.ts` | `apps/booth/test/session.test.ts` | Built |
| REQ-SEC-023, REQ-SEC-024 | BS-T02 | `apps/booth/lib/instructions.ts`, `apps/booth/lib/ratelimit.ts` | `apps/booth/test/instructions.test.ts`, `apps/booth/test/ratelimit.test.ts` | Path check needed |
| REQ-SEC-010, REQ-SEC-016 | BS-T03 | `apps/booth/lib/repository/*.ts` | `apps/booth/test/repository.test.ts` | Built |
| REQ-CST-001, REQ-CST-003, REQ-CST-007 | T-013, T-030 | `docs/COST.md`, `infra/src/stacks/budget-stack.ts` | `cdk synth` output review | Path check needed |
| REQ-CST-002 | T-017, T-030 | `docs/COST.md` | recomputation from saved usage | Path check needed |
| REQ-CST-004 | T-026, BS-T13 | `apps/booth/demo-data/*` | `apps/booth/test/demo.test.tsx` | Path check needed |
| REQ-CST-006 | T-030, T-033 | `docs/deploy.md` | manual check after deploy | Path check needed |
| REQ-DEM-001, REQ-DEM-002, REQ-DEM-007, REQ-DEM-003 | BS-T13, T-026 | `apps/booth/app/demo/page.tsx` | `apps/booth/test/demo.test.tsx` | Built |
| REQ-DEM-004 | T-035, T-037 | `KIRO_USAGE.md` | path existence check in review | Not started |
| REQ-DEM-005, REQ-DEM-008 | T-034 | `docs/DEMO-SCRIPT.md` | manual | Path check needed |
| REQ-DEM-006 | T-036, T-038 | `README.md`, `LICENSE`, `.kiro/` | `npm run kiro:check` | Path check needed |
| REQ-STU-001 | BS-T05, BS-T08, BS-T16 | `apps/booth/app/app/**` | `apps/booth/e2e/flow.spec.ts`, `apps/booth/test/routes.test.ts` | Path check needed |
| REQ-STU-005 | BS-T05, BS-T08 | `apps/booth/app/app/**` | `apps/booth/e2e/flow.spec.ts` | Path check needed |
| REQ-STU-002, REQ-STU-004 | BS-T07, BS-T08 | `apps/booth/components/timeline/*`, `apps/booth/components/cues/*` | `apps/booth/test/timeline.test.tsx` | Built |
| REQ-STU-003 | BS-T09 | `apps/booth/lib/useSchedule.ts` | `apps/booth/test/schedule.test.ts` | Built |
| REQ-STU-006 | BS-T06 | `apps/booth/components/progress/StageList.tsx` | `apps/booth/test/progress.test.tsx` | Built |
| REQ-STU-023, REQ-STU-025 | BS-T06, T-021 | `apps/booth/app/api/projects/[id]/analyze/route.ts`, `worker/src/handler.ts` | `apps/booth/test/runs.test.ts`, `worker/test/cancel.test.ts` | Path check needed |
| REQ-STU-024 | BS-T05 | `apps/booth/app/api/projects/[id]/route.ts` | `apps/booth/test/projects.test.ts` | Path check needed |
| REQ-STU-026 | BS-T06, BS-T08 | `apps/booth/components/progress/StageList.tsx`, `apps/booth/components/cues/*` | `apps/booth/test/states.test.tsx` | Path check needed |
| REQ-STU-027 | BS-T08 | `apps/booth/app/api/projects/[id]/cues/[cueId]/transition/route.ts` | `apps/booth/test/transition.test.ts` | Built |
| REQ-STU-007 | BS-T15 | `apps/booth/app/page.tsx` | `apps/booth/e2e/static.spec.ts` | Path check needed |
| REQ-STU-008, REQ-STU-013 | T-019, BS-T01 | `docs/adr/0009-visual-identity.md`, `tokens.css`, `apps/booth/app/globals.css` | `scripts/check-style.test.ts` | Path check needed |
| REQ-STU-009, REQ-STU-014, REQ-STU-015, REQ-STU-016 | BS-T09, BS-T11 | `apps/booth/components/listen/*`, `apps/booth/app/api/projects/[id]/cues/[cueId]/audio/route.ts` | `apps/booth/test/listen.test.tsx` | Built |
| REQ-STU-010 | BS-T09, BS-T11, T-021 | `apps/booth/components/listen/*`, `worker/src/handler.ts` (audio render, stage 7) | `apps/booth/test/listen.test.tsx`, `worker/test/measure.test.ts` | Built |
| REQ-STU-011, REQ-STU-017 | BS-T11 | `apps/booth/app/api/projects/[id]/cues/[cueId]/flag/route.ts` | `apps/booth/test/flag.test.ts` | Path check needed |
| REQ-STU-020 | BS-T05, BS-T08 | `apps/booth/components/settings/*`, `apps/booth/app/api/projects/route.ts` | `apps/booth/test/settings.test.tsx` | Path check needed |
| REQ-STU-021, REQ-STU-022 | BS-T07 | `apps/booth/components/timeline/*` | `apps/booth/test/timeline.test.tsx` | Built |
| REQ-STU-012, REQ-STU-018, REQ-STU-019 | BS-T08, BS-T17 | `apps/booth/components/settings/*`, `apps/booth/app/api/projects/[id]/route.ts`, `apps/booth/lib/settings.ts` | `apps/booth/test/settings.test.tsx` | Path check needed |
| REQ-USH-001, REQ-USH-002, REQ-USH-008 | UC-T01, UC-T02, UC-T03 | `apps/usher/src/rules/videoDescriptionTrack.ts` | `apps/usher/test/rule.test.ts` | Built |
| REQ-USH-003, REQ-USH-007, REQ-USH-012 | UC-T04 | `apps/usher/src/report.ts` | `apps/usher/test/report.test.ts` | Built |
| REQ-USH-004, REQ-USH-009 | UC-T01, UC-T05 | `apps/usher/src/cli.ts` | `apps/usher/test/e2e.test.ts` | Built |
| REQ-USH-005, REQ-USH-010 | UC-T06 | `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | JSON parse plus `npm run kiro:check` | Built |
| REQ-USH-006, REQ-USH-011 | UC-T07 | `apps/usher/power/POWER.md` | `npm run style:check` | Path check needed |
| REQ-MCP-001 | PM-T01, PM-T08 | `mcp/projectionist/src/index.ts` | `mcp/projectionist/test/server.test.ts` | Built |
| REQ-MCP-002, REQ-MCP-007 | PM-T02 | `mcp/projectionist/src/sandbox.ts` | `mcp/projectionist/test/sandbox.test.ts` | Built |
| REQ-MCP-003, REQ-MCP-008, REQ-MCP-004, REQ-MCP-009 | PM-T07 | `mcp/projectionist/src/errors.ts` | `mcp/projectionist/test/errors.test.ts` | Built |
| REQ-MCP-005, REQ-MCP-010, REQ-MCP-006, REQ-MCP-011 | PM-T06 | `mcp/projectionist/src/tools/readTitleCards.ts` | `mcp/projectionist/test/readTitleCards.test.ts` | Built |

## Property to REQ map

| Property | REQ ids | Planned test |
|---|---|---|
| P1 | REQ-SCH-002, REQ-PRD-004 | `core/test/properties.test.ts` |
| P2 | REQ-SCH-003, REQ-SCH-005 | `core/test/properties.test.ts` |
| P3 | REQ-SCH-004 | `core/test/properties.test.ts` |
| P4 | REQ-SCH-011 | `core/test/properties.test.ts` |
| P5 | REQ-SCH-006 | `core/test/properties.test.ts` |
| P6 | REQ-SCH-008, REQ-SCH-009 | `core/test/properties.test.ts` |
| P7 | REQ-EXP-001, REQ-EXP-002, REQ-EXP-008 | `core/test/properties.test.ts` |
| P8 | REQ-SCH-012 | `core/test/properties.test.ts` |
| P9 | REQ-SCH-010, REQ-EXP-004, REQ-PRD-003 | `core/test/properties.test.ts` |
| P10 | REQ-EXP-001, REQ-EXP-003, REQ-REV-007 | `core/test/properties.test.ts` |

## Verification evidence

None recorded here. Statuses in this file are computed from files and citations by `node scripts/report-task-status.mjs`; that script does not run tests, so a Built row is not evidence that a test run passed. Command output, dates and commit hashes belong in the task or gate record, not in the Status column.

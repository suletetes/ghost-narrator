# Task status report

Date (UTC): 2026-11-15. Command: `node scripts/report-task-status.mjs` on branch audit/full-system-audit, run by hand in a shell, not by a Kiro hook. The script reads files and citations. It does not run tests.

Rows: 114. Path check needed: 51, Built: 61, Not started: 2

| Status | REQ ids | Missing code | Missing tests | Cited |
|---|---|---|---|---|
| Path check needed | REQ-PRD-001, REQ-PRD-007 | none | apps/booth/e2e/flow.spec.ts | no |
| Built | REQ-PRD-002, REQ-PRD-008, REQ-PRD-004, REQ-PRD-005, REQ-PRD-006, REQ-PRD-009 | none | none | yes |
| Path check needed | REQ-PRD-003 | none | none | no |
| Built | REQ-ING-001, REQ-ING-007, REQ-ING-003, REQ-ING-004, REQ-ING-008 | none | none | yes |
| Path check needed | REQ-ING-002 | none | worker/test/probe.test.ts | yes |
| Path check needed | REQ-ING-005 | published/CATALOG.json | none | no |
| Path check needed | REQ-ING-006, REQ-SEC-003, REQ-SEC-013, REQ-SEC-004, REQ-SEC-014 | apps/booth/lib/drafter/bedrock.ts | apps/booth/test/injection.test.ts | yes |
| Path check needed | REQ-SHT-001, REQ-SHT-006, REQ-SHT-007 | none | worker/test/scenes.test.ts | yes |
| Built | REQ-SHT-002, REQ-SHT-003, REQ-SHT-005 | none | none | yes |
| Path check needed | REQ-SHT-004 | none | worker/test/keyframes.test.ts | yes |
| Path check needed | REQ-TIT-001 | none | worker/test/black.test.ts | yes |
| Path check needed | REQ-TIT-002, REQ-TIT-007, REQ-TIT-011 | apps/booth/lib/drafter/bedrock.ts | apps/booth/test/readcard.test.ts | yes |
| Built | REQ-TIT-003 | none | none | yes |
| Built | REQ-TIT-004, REQ-TIT-006, REQ-TIT-009, REQ-TIT-010 | none | none | yes |
| Built | REQ-TIT-008 | none | none | yes |
| Built | REQ-TIT-005 | none | none | yes |
| Path check needed | REQ-TIT-012 | apps/booth/lib/drafter/bedrock.ts | apps/booth/test/readcard-errors.test.ts | yes |
| Path check needed | REQ-SPC-001, REQ-SPC-002, REQ-SPC-007 | none | worker/test/silence.test.ts | yes |
| Built | REQ-SPC-003, REQ-SPC-004 | none | none | yes |
| Path check needed | REQ-SPC-005, REQ-SPC-006 | apps/booth/components/timeline/SpeechEditor.tsx | none | yes |
| Path check needed | REQ-DRF-001, REQ-DRF-002, REQ-DRF-010, REQ-DRF-005 | apps/booth/lib/drafter/bedrock.ts | apps/booth/test/drafter.test.ts | yes |
| Path check needed | REQ-DRF-015, REQ-DRF-016, REQ-DRF-017 | apps/booth/lib/drafter/prompt.ts | apps/booth/test/prompt.test.ts | yes |
| Path check needed | REQ-DRF-003 | apps/booth/lib/drafter/bedrock.ts | apps/booth/test/drafter-config.test.ts | yes |
| Path check needed | REQ-DRF-004, REQ-DRF-011 | apps/booth/lib/drafter/cache.ts | apps/booth/test/cache.test.ts | yes |
| Path check needed | REQ-DRF-006, REQ-DRF-007, REQ-DRF-012, REQ-DRF-013, REQ-DRF-018, REQ-CRT-004 | apps/booth/lib/drafter/validate.ts | apps/booth/test/drafter-errors.test.ts | yes |
| Not started | REQ-DRF-008, REQ-DRF-009, REQ-DRF-014 | apps/booth/lib/drafter/prompt.ts | apps/booth/test/prompt.test.ts | no |
| Path check needed | REQ-CRT-001, REQ-CRT-002, REQ-CRT-005, REQ-CRT-003, REQ-CRT-006, REQ-CRT-007 | apps/booth/lib/critic/critic.ts | apps/booth/test/critic.test.ts | yes |
| Path check needed | REQ-SCH-001, REQ-SCH-015 | apps/booth/lib/measure/polly.ts | apps/booth/test/measure.test.ts | yes |
| Built | REQ-SCH-002, REQ-SCH-016 | none | none | yes |
| Built | REQ-SCH-003, REQ-SCH-005 | none | none | yes |
| Built | REQ-SCH-004 | none | none | yes |
| Built | REQ-SCH-006 | none | none | yes |
| Built | REQ-SCH-007, REQ-SCH-013, REQ-SCH-018 | none | none | yes |
| Path check needed | REQ-SCH-019 | none | none | no |
| Built | REQ-SCH-008, REQ-SCH-017, REQ-SCH-009 | none | none | yes |
| Built | REQ-SCH-020, REQ-SCH-021 | none | none | yes |
| Built | REQ-SCH-010 | none | none | yes |
| Built | REQ-SCH-011 | none | none | yes |
| Built | REQ-SCH-012 | none | none | yes |
| Built | REQ-SCH-014 | none | none | yes |
| Built | REQ-REV-001, REQ-REV-002, REQ-REV-003, REQ-REV-010, REQ-REV-011 | none | none | yes |
| Built | REQ-REV-014, REQ-REV-015, REQ-REV-016 | none | none | yes |
| Built | REQ-REV-017, REQ-REV-018 | none | none | yes |
| Built | REQ-REV-004, REQ-REV-005, REQ-REV-009, REQ-REV-013 | none | none | yes |
| Built | REQ-REV-006, REQ-REV-008, REQ-REV-012 | none | none | yes |
| Built | REQ-REV-007, REQ-EXP-003, REQ-EXP-009 | none | none | yes |
| Built | REQ-EXP-001, REQ-EXP-004 | none | none | yes |
| Built | REQ-EXP-002, REQ-EXP-008 | none | none | yes |
| Built | REQ-EXP-010 | none | none | yes |
| Built | REQ-EXP-005 | none | none | yes |
| Built | REQ-EXP-011 | none | none | yes |
| Built | REQ-EXP-006 | none | none | yes |
| Built | REQ-EXP-007 | none | none | yes |
| Built | REQ-AUD-001, REQ-AUD-002 | none | none | yes |
| Path check needed | REQ-AUD-001 | none | apps/booth/test/settings.test.tsx | yes |
| Path check needed | REQ-AUD-003 | apps/booth/lib/drafter/bedrock.ts | apps/booth/test/drafter.test.ts | yes |
| Path check needed | REQ-AUD-004, REQ-AUD-005 | none | apps/booth/test/audit.test.tsx | yes |
| Built | REQ-AUD-006 | none | none | yes |
| Path check needed | REQ-A11Y-001, REQ-A11Y-002, REQ-A11Y-003 | none | apps/booth/e2e/keyboard.spec.ts | yes |
| Path check needed | REQ-A11Y-004, REQ-A11Y-006, REQ-A11Y-010 | none | apps/booth/e2e/reflow.spec.ts | no |
| Built | REQ-A11Y-005 | none | none | yes |
| Built | REQ-A11Y-007 | none | none | yes |
| Built | REQ-A11Y-008, REQ-A11Y-011, REQ-A11Y-012 | none | none | yes |
| Built | REQ-A11Y-009 | none | none | yes |
| Path check needed | REQ-A11Y-013 | none | none | no |
| Path check needed | REQ-A11Y-014, REQ-A11Y-015, REQ-A11Y-016 | none | apps/booth/test/dialog.test.tsx | yes |
| Path check needed | REQ-A11Y-017, REQ-A11Y-018 | none | apps/booth/e2e/keyboard.spec.ts | yes |
| Path check needed | REQ-SEC-001, REQ-SEC-011, REQ-SEC-002, REQ-SEC-012 | infra/lib/*.ts | evidence/security/ | yes |
| Built | REQ-SEC-005, REQ-SEC-015 | none | none | yes |
| Built | REQ-SEC-006 | none | none | yes |
| Built | REQ-SEC-007, REQ-CST-005 | none | none | yes |
| Built | REQ-SEC-026 | none | none | yes |
| Path check needed | REQ-SEC-008 | none | apps/booth/test/headers.test.ts | yes |
| Path check needed | REQ-SEC-009 | none | worker/test/exec.test.ts | yes |
| Built | REQ-SEC-017, REQ-SEC-018, REQ-SEC-021 | none | none | yes |
| Built | REQ-SEC-019, REQ-SEC-020 | none | none | yes |
| Path check needed | REQ-SEC-022 | none | none | no |
| Built | REQ-SEC-025 | none | none | yes |
| Path check needed | REQ-SEC-023, REQ-SEC-024 | apps/booth/lib/instructions.ts, apps/booth/lib/ratelimit.ts | apps/booth/test/instructions.test.ts, apps/booth/test/ratelimit.test.ts | yes |
| Built | REQ-SEC-010, REQ-SEC-016 | none | none | yes |
| Path check needed | REQ-CST-001, REQ-CST-003, REQ-CST-007 | infra/lib/budgets.ts | none | no |
| Path check needed | REQ-CST-002 | none | none | no |
| Path check needed | REQ-CST-004 | apps/booth/demo-data/* | none | no |
| Path check needed | REQ-CST-006 | none | none | no |
| Built | REQ-DEM-001, REQ-DEM-002, REQ-DEM-007, REQ-DEM-003 | none | none | yes |
| Not started | REQ-DEM-004 | none | none | no |
| Path check needed | REQ-DEM-005, REQ-DEM-008 | none | none | no |
| Path check needed | REQ-DEM-006 | none | none | no |
| Path check needed | REQ-STU-001 | none | apps/booth/e2e/flow.spec.ts, apps/booth/test/routes.test.ts | no |
| Path check needed | REQ-STU-005 | none | apps/booth/e2e/flow.spec.ts | yes |
| Built | REQ-STU-002, REQ-STU-004 | none | none | yes |
| Built | REQ-STU-003 | none | none | yes |
| Built | REQ-STU-006 | none | none | yes |
| Path check needed | REQ-STU-023, REQ-STU-025 | none | apps/booth/test/runs.test.ts, worker/test/cancel.test.ts | yes |
| Path check needed | REQ-STU-024 | none | none | no |
| Path check needed | REQ-STU-026 | none | apps/booth/test/states.test.tsx | yes |
| Built | REQ-STU-027 | none | none | yes |
| Path check needed | REQ-STU-007 | none | apps/booth/e2e/static.spec.ts | no |
| Path check needed | REQ-STU-008, REQ-STU-013 | none | none | no |
| Built | REQ-STU-009, REQ-STU-014, REQ-STU-015, REQ-STU-016 | none | none | yes |
| Built | REQ-STU-010 | none | none | yes |
| Path check needed | REQ-STU-011, REQ-STU-017 | none | apps/booth/test/flag.test.ts | yes |
| Path check needed | REQ-STU-020 | none | apps/booth/test/settings.test.tsx | yes |
| Built | REQ-STU-021, REQ-STU-022 | none | none | yes |
| Path check needed | REQ-STU-012, REQ-STU-018, REQ-STU-019 | none | apps/booth/test/settings.test.tsx | yes |
| Built | REQ-USH-001, REQ-USH-002, REQ-USH-008 | none | none | yes |
| Built | REQ-USH-003, REQ-USH-007, REQ-USH-012 | none | none | yes |
| Built | REQ-USH-004, REQ-USH-009 | none | none | yes |
| Built | REQ-USH-005, REQ-USH-010 | none | none | yes |
| Path check needed | REQ-USH-006, REQ-USH-011 | none | none | no |
| Path check needed | REQ-MCP-001 | none | mcp/projectionist/test/tools.test.ts | yes |
| Built | REQ-MCP-002, REQ-MCP-007 | none | none | yes |
| Built | REQ-MCP-003, REQ-MCP-008, REQ-MCP-004, REQ-MCP-009 | none | none | yes |
| Built | REQ-MCP-005, REQ-MCP-010, REQ-MCP-006, REQ-MCP-011 | none | none | yes |


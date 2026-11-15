# Tasks: Projectionist MCP server

**Version:** 0.1
**Status:** Partly built. `mcp/projectionist/src/index.ts` exports the four tool names. Each task below is Planned until its acceptance is met.
**Parent plan:** `.kiro/specs/ghost-narrator/tasks.md` (umbrella task T-024 covers this list). REQ ids are defined in `.kiro/specs/ghost-narrator/requirements.md`.

## PM-T01 Server scaffold and shared-code decision

- **Depends on:** PC-T10
- **REQ:** REQ-MCP-001, REQ-MCP-003, REQ-MCP-008
- **Files:** `mcp/projectionist/src/index.ts`, `mcp/projectionist/src/errors.ts`, `mcp/projectionist/package.json`
- **Acceptance:** stdio server lists four tools with the input schemas of design section 4. Assumption A-29 records the shared package decision: the ffmpeg wrappers and the OCR adapter move to a shared package, and this server does not import from `apps/booth`. The owner confirms it before PM-T06 starts.
- **Verify:** `npm run typecheck`, `npm test -- mcp/projectionist`

## PM-T02 Path sandbox and catalog

- **Depends on:** PM-T01
- **REQ:** REQ-MCP-002, REQ-SEC-009, REQ-MCP-007
- **Files:** `mcp/projectionist/src/sandbox.ts`, `mcp/projectionist/src/catalog.ts`, tests
- **Acceptance:** AC-MCP-10. Symlink escape test passes.
- **Verify:** `npm test -- mcp/projectionist/test/sandbox.test.ts`

## PM-T03 detect_shots

- **Depends on:** PM-T02, PC-T09
- **REQ:** REQ-SHT-001, REQ-SHT-002, REQ-SHT-003, REQ-SHT-005, REQ-SHT-006, REQ-SHT-007
- **Files:** `mcp/projectionist/src/tools/detectShots.ts`, tests
- **Acceptance:** AC-MCP-1, AC-MCP-2.
- **Verify:** `npm test -- mcp/projectionist/test/detectShots.test.ts`

## PM-T04 detect_speech

- **Depends on:** PM-T02, PC-T03
- **REQ:** REQ-SPC-001, REQ-SPC-002, REQ-SPC-003, REQ-SPC-004, REQ-SPC-007
- **Files:** `mcp/projectionist/src/tools/detectSpeech.ts`, tests
- **Acceptance:** AC-MCP-3, AC-MCP-4.
- **Verify:** `npm test -- mcp/projectionist/test/detectSpeech.test.ts`

## PM-T05 extract_frames

- **Depends on:** PM-T02
- **REQ:** REQ-SHT-004, REQ-SEC-009
- **Files:** `mcp/projectionist/src/tools/extractFrames.ts`, tests
- **Acceptance:** AC-MCP-5, AC-MCP-6.
- **Verify:** `npm test -- mcp/projectionist/test/extractFrames.test.ts`

## PM-T06 read_title_cards

- **Depends on:** PM-T02, PC-T09, PM-T01 (Assumption A-29 confirmed)
- **REQ:** REQ-TIT-001, REQ-TIT-002, REQ-TIT-006, REQ-TIT-007, REQ-MCP-005, REQ-MCP-006, REQ-MCP-010, REQ-MCP-011, REQ-TIT-009, REQ-TIT-010, REQ-TIT-011
- **Files:** `mcp/projectionist/src/tools/readTitleCards.ts`, tests
- **Acceptance:** AC-MCP-7, AC-MCP-8, AC-MCP-9, AC-MCP-13.
- **Verify:** `npm test -- mcp/projectionist/test/readTitleCards.test.ts`

## PM-T07 Timeouts and error mapping

- **Depends on:** PM-T03, PM-T04, PM-T05, PM-T06
- **REQ:** REQ-MCP-003, REQ-MCP-004, REQ-SHT-006, REQ-MCP-008, REQ-MCP-009, REQ-SHT-007
- **Files:** `mcp/projectionist/src/errors.ts`, tests
- **Acceptance:** AC-MCP-11, AC-MCP-12.
- **Verify:** `npm test -- mcp/projectionist/test/errors.test.ts`

## PM-T08 Activate Kiro configuration

- **Depends on:** PM-T07
- **REQ:** REQ-MCP-001
- **Files:** `.kiro/settings/mcp.json`, `mcp/projectionist/README.md`
- **Acceptance:** Build output exists at `mcp/projectionist/dist/index.js`. The Planned label is removed in the same commit. No secrets in the file.
- **Verify:** `npm --workspace @ghost-narrator/projectionist run build`, `npm run kiro:check`, `npm run style:check`

# Requirements: Projectionist MCP server

**Version:** 0.1
**Status:** Partly built. `mcp/projectionist/src/index.ts` exports the four tool names. Each requirement is Planned until its task is accepted.
**Parent:** `.kiro/specs/ghost-narrator/requirements.md` defines every REQ id. This file selects the ids that the MCP server must satisfy and adds tool-level acceptance criteria. It does not define new ids.

## 1. Scope

A local MCP server that lets a Kiro agent inspect a video the same way the worker does: find shot boundaries, find speech and silence, extract keyframes, and read title cards. It shares ffmpeg logic with `worker/` and the pure functions in `core/`. It is a developer tool. It is not part of the deployed web app.

## 2. Requirements covered

| Area | REQ ids |
|---|---|
| Tools | REQ-MCP-001, REQ-MCP-002, REQ-MCP-007, REQ-MCP-003, REQ-MCP-008, REQ-MCP-004, REQ-MCP-009, REQ-MCP-005, REQ-MCP-010, REQ-MCP-006, REQ-MCP-011 |
| Shots | REQ-SHT-001, REQ-SHT-002, REQ-SHT-003, REQ-SHT-004, REQ-SHT-005 |
| Speech | REQ-SPC-001, REQ-SPC-002, REQ-SPC-007, REQ-SPC-003 |
| Title cards | REQ-TIT-001, REQ-TIT-002, REQ-TIT-006, REQ-TIT-009, REQ-TIT-010, REQ-TIT-007, REQ-TIT-011 |
| Safety | REQ-SEC-003, REQ-SEC-013, REQ-SEC-009 |
| Errors | REQ-SHT-006, REQ-SHT-007 |

## 3. Tool acceptance criteria

| Tool | Input | Output | Acceptance |
|---|---|---|---|
| `detect_shots` | `path` or `catalogId`, optional `threshold` (default 0.25), optional `mergeWindowMs` (default 1000) | `shots[]` with id, start, end, index, plus the threshold and window used | AC-MCP-1: shots cover the whole duration with no gap or overlap. AC-MCP-2: the parameters used are echoed (REQ-SHT-005). |
| `detect_speech` | `path` or `catalogId`, optional `noiseDb`, optional `minSilenceMs` | `speech[]` spans, `gaps[]`, plus noise floor and minimum silence used | AC-MCP-3: gaps are the complement of speech over the duration (REQ-SPC-003). AC-MCP-4: a file with no audio returns one gap (REQ-SPC-004). |
| `extract_frames` | `path` or `catalogId`, `times[]` or `shotIds[]`, optional `maxWidth` | `frames[]` with time and output path | AC-MCP-5: output stays inside the working directory. AC-MCP-6: at most 50 frames per call. |
| `read_title_cards` | `path` or `catalogId`, optional `blackMinMs` | `cards[]` with start, end, `text`, `textIsUntrusted: true`, `provider` | AC-MCP-7: text is marked untrusted (REQ-MCP-005, REQ-MCP-010). AC-MCP-8: empty OCR gives `text: ""` and `status: "text not read"` (REQ-TIT-006, REQ-TIT-009, REQ-TIT-010). AC-MCP-9: the provider field says which service read the text (REQ-MCP-006, REQ-MCP-011). |

Defaults and limits: `noiseDb` -30 dB and `minSilenceMs` 500 (Assumption A-05). `blackMinMs` 1000 (Assumption A-04). `maxWidth` 640 with maximum 1920, and `times` and `shotIds` at most 50 entries (Assumption A-27). Status values are `ok`, `text not read`, `ocr not configured` and `ocr failed`. Provider values are `bedrock` and `none`.

Common criteria:

- AC-MCP-10: A path outside the configured working directory returns `{ error: { code: "E_VALIDATION" } }` and reads nothing (REQ-MCP-002, REQ-MCP-007).
- AC-MCP-11: A tool failure returns an error object with a code from the taxonomy and does not throw (REQ-MCP-003, REQ-MCP-008).
- AC-MCP-12: ffmpeg is invoked with argument arrays and a timeout (default 60 s). A timeout returns `E_FFMPEG` (REQ-MCP-004, REQ-MCP-009, REQ-SEC-009).
- AC-MCP-13: Without explicit environment variables, `read_title_cards` makes no network call and returns candidates with `text: ""` and `status: "ocr not configured"` (REQ-MCP-006, REQ-MCP-011).
- AC-MCP-14: An unknown catalog id returns `{ error: { code: "E_NOT_FOUND" } }` and reads nothing (REQ-MCP-002, REQ-MCP-008).
- AC-MCP-15: `extract_frames` returns `E_VALIDATION` with the index of any time at or after the clip duration, and reads nothing. A `shotIds` entry that matches no shot returns `E_NOT_FOUND`.

## 4. Non-functional

- Transport: stdio. Node 22.
- Tool descriptions state that outputs are measurements from automatic detection and can be wrong.
- No secrets in `.kiro/settings/mcp.json`. Environment variable names only.

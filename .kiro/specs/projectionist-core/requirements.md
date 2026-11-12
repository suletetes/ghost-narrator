# Requirements: Projectionist core

**Version:** 0.1
**Status:** Pre-alpha. Specification only. Only the types in `core/src/index.ts` exist.
**Parent:** `.kiro/specs/ghost-narrator/requirements.md` defines every REQ id. This file selects the ids that `core/` and the ffmpeg worker logic must satisfy and adds module acceptance criteria. It does not define new ids.

## 1. Scope

`core/` is pure TypeScript with no I/O: types, interval utilities, gap derivation, the scheduler, the WebVTT codec and validator, the cue lifecycle state machine, and the export builder. The `worker/` workspace wraps ffmpeg and feeds `core/` with shots, read-aloud blocks and speech spans.

Out of scope here: UI (see `booth-studio`), the CLI (see `usher-cli`), the MCP server (see `projectionist-mcp`), and any AWS call. AWS access sits behind interfaces defined in the umbrella design section 3.2.

## 2. Requirements covered

| Module | REQ ids |
|---|---|
| Types and config | REQ-SCH-014, REQ-REV-001, REQ-TIT-005 |
| Gap derivation | REQ-SPC-003, REQ-SPC-004, REQ-TIT-003 |
| Scheduler | REQ-SCH-001, REQ-SCH-015, REQ-SCH-002, REQ-SCH-016, REQ-SCH-003, REQ-SCH-004, REQ-SCH-005, REQ-SCH-006, REQ-SCH-007, REQ-SCH-008, REQ-SCH-017, REQ-SCH-009, REQ-SCH-010, REQ-SCH-011, REQ-SCH-012, REQ-SCH-013, REQ-SCH-018, REQ-SCH-014 |
| Lifecycle | REQ-REV-001, REQ-REV-002, REQ-REV-003, REQ-REV-010, REQ-REV-011, REQ-REV-004, REQ-REV-005, REQ-REV-009, REQ-REV-013, REQ-AUD-001, REQ-AUD-002 |
| WebVTT codec and validator | REQ-EXP-001, REQ-EXP-002, REQ-EXP-005, REQ-EXP-008 |
| Export builder | REQ-EXP-003, REQ-EXP-009, REQ-EXP-004, REQ-REV-007, REQ-PRD-003 |
| Shot and cut logic | REQ-SHT-002, REQ-SHT-003, REQ-SHT-005 |
| Title card logic | REQ-TIT-004, REQ-TIT-008, REQ-TIT-006, REQ-TIT-009, REQ-TIT-010 |
| Worker ffmpeg wrappers | REQ-ING-002, REQ-SHT-001, REQ-SHT-004, REQ-SHT-006, REQ-SHT-007, REQ-TIT-001, REQ-SPC-001, REQ-SPC-002, REQ-SPC-007, REQ-SEC-009 |
| Properties P1 to P10 | see umbrella design section 7 |

## 3. Module acceptance criteria

**Gap derivation**

- AC-GAP-1: For speech `[1000, 2000)` and a read-aloud block `[2000, 3000)` over a 5000 ms clip, gaps are `[0, 1000)` and `[3000, 5000)` (REQ-SPC-003, REQ-TIT-003).
- AC-GAP-2: A clip with no audio and no read-aloud blocks yields one gap covering the whole duration (REQ-SPC-004).

**Scheduler**

- AC-SCH-1: Output is identical for identical input and for a permuted cue array (REQ-SCH-006).
- AC-SCH-2: A cue of 3000 ms with a single 2000 ms gap in tolerance is `unplaced` with reason `no-gap` (REQ-SCH-007, REQ-SCH-013, REQ-SCH-018).
- AC-SCH-3: A `draft` cue never appears in any output field (REQ-SCH-010).
- AC-SCH-4: Invalid input (negative time, start not before end, unsorted speech) returns `E_VALIDATION` (REQ-SCH-014).
- AC-SCH-5: An `extended` cue yields a pause whose `at` is not inside speech or a read-aloud block, and whose duration respects the max and the budget (REQ-SCH-008, REQ-SCH-017, REQ-SCH-009).

**Lifecycle**

- AC-LIFE-1: Every transition in the umbrella design section 5 table succeeds for a human actor and every other pair returns `E_STATE_ILLEGAL_TRANSITION` without changing the input (REQ-REV-003, REQ-REV-010, REQ-REV-011).
- AC-LIFE-2: The system actor cannot produce `approved`, `extended` or `rejected` (REQ-REV-002).
- AC-LIFE-3: Editing an approved cue returns it to `draft` (REQ-REV-004).

**WebVTT**

- AC-VTT-1: Output starts with `WEBVTT`, uses `HH:MM:SS.mmm` timestamps and a blank line between cues (REQ-EXP-001).
- AC-VTT-2: Text containing `&`, `<` and `-->` is escaped and parses back to the same normalized text (REQ-EXP-008, REQ-EXP-002).
- AC-VTT-3: `validate:vtt` exits non-zero on a file with overlapping cues, a cue whose start is not before its end, a missing header, or malformed timestamps.
- AC-VTT-4: An `extended` cue carries a `NOTE` line and a sidecar record (REQ-EXP-005).

**Export**

- AC-EXP-1: With any approved cue unplaced, export returns `E_EXPORT_BLOCKED` listing the cue ids (REQ-EXP-003, REQ-EXP-009).
- AC-EXP-2: Exported cue ids equal the set of `approved` and `extended` cue ids when the schedule is feasible (REQ-EXP-001, REQ-EXP-004).

**Shots and title cards**

- AC-SHT-1: Cuts closer than the merge window collapse to one cut. Shots cover `[0, duration)` with no gap or overlap (REQ-SHT-002, REQ-SHT-003).
- AC-TIT-1: A 35-word card at 160 words per minute has a reading time of about 13 s and is flagged when the on-screen time is shorter (REQ-TIT-004, REQ-TIT-008).

**Worker**

- AC-WRK-1: ffmpeg is called with argument arrays and a timeout, never a shell string (REQ-SEC-009).
- AC-WRK-2: A failed ffmpeg call returns `E_FFMPEG` with the stage name (REQ-SHT-006, REQ-SHT-007).

## 4. Non-functional

- No file in `core/src` imports from Node I/O modules, the AWS SDK or React. Enforced by an ESLint rule (PC-T01).
- All times are integer milliseconds. Fractional input is rejected by validation (REQ-SCH-014).
- Public functions are total for valid input and never throw for validation errors; they return a typed `Result`.

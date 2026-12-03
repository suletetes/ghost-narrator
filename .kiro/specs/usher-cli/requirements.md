# Requirements: Usher CLI, hook and Power

**Version:** 0.1
**Status:** Partly built. The prototype files `apps/usher/src/alternative.ts` and `apps/usher/src/index.ts` exist. Each requirement below is Planned until its task is accepted.
**Parent:** `.kiro/specs/ghost-narrator/requirements.md` defines every REQ id. This file selects the ids that Usher must satisfy and adds acceptance criteria. It does not define new ids.

## 1. Scope

Usher finds `<video>` elements that have no description track. It ships as three things: a CLI (`usher lint`), a Kiro hook that runs the lint when files change, and a Kiro Power that documents the tool for agents. It checks markup. It does not judge whether a description is good and does not claim conformance.

## 2. Requirements covered

| Area | REQ ids |
|---|---|
| Lint behavior | REQ-USH-001, REQ-USH-002, REQ-USH-008, REQ-USH-003, REQ-USH-004, REQ-USH-009, REQ-USH-007, REQ-USH-012 |
| Hook | REQ-USH-005, REQ-USH-010 |
| Power | REQ-USH-006, REQ-USH-011 |
| Claims | REQ-PRD-002, REQ-PRD-008, REQ-PRD-006, REQ-PRD-009 |
| Descriptions playback note | REQ-EXP-007 |
| Safety | REQ-SEC-003, REQ-SEC-013 |

## 3. Acceptance criteria

- AC-USH-1: `<video src="a.mp4"></video>` with no child `<track>` is reported with file, line, column and a fix hint (REQ-USH-001, REQ-USH-002, REQ-USH-008).
- AC-USH-2: `<video><track kind="descriptions" src="a.vtt"></video>` passes (REQ-USH-001).
- AC-USH-3: `<track kind="captions">` alone does not satisfy the rule, because captions are not descriptions (REQ-USH-001).
- AC-USH-4: A `<video>` with a non-empty `data-usher-alt` attribute is reported as "alternative present, not verified" with its value printed, and does not fail the run. The value is not checked, so any non-empty value counts, and nothing confirms that the alternative exists. An `aria-describedby` attribute is ordinary hint text, so it is reported as information and never satisfies the rule (REQ-USH-001, REQ-USH-007, REQ-USH-012).
- AC-USH-5: JSX `<video>` and `<track kind="descriptions" />` are handled in `.jsx` and `.tsx` files, including self-closing tags and spread props reported as "unknown" rather than guessed (REQ-USH-001).
- AC-USH-6: The exit code is 1 when at least one video lacks a track or alternative, and 0 otherwise. A usage error or an unreadable file exits 2 (REQ-USH-002, REQ-USH-008).
- AC-USH-7: `--json` prints an array of findings with `file`, `line`, `column`, `rule`, `severity` and `hint` (REQ-USH-003).
- AC-USH-8: The CLI never writes to a scanned file. No `--fix` option exists in the first release (REQ-USH-004, REQ-USH-009).
- AC-USH-9: Output never says "compliant", "conformant" or "passes WCAG". A clean run prints "No videos without a description track or documented alternative found" and a note that this checks markup only (REQ-USH-007, REQ-USH-012, REQ-PRD-002, REQ-PRD-008).
- AC-USH-10: File contents are treated as data. Comments or text that look like instructions have no effect (REQ-SEC-003, REQ-SEC-013).
- AC-USH-11: The hint text mentions that browsers do not natively support `<track kind="descriptions">` and suggests a playback fallback (REQ-EXP-007).
- AC-USH-12: A file that cannot be parsed is skipped and reported as a `parse-error` finding with severity `info`. It does not change the exit code (REQ-USH-008).
- AC-USH-13: `--ext` accepts only `html`, `jsx` and `tsx`. Any other value is a usage error that exits 2 and names the value. `--ignore` takes one glob, and an invalid glob is a usage error (exit 2).

## 4. Non-functional

- Node 22. No network access. No dependency that runs code from scanned files.
- Scans 1000 small files without reading outside the given paths. Speed is measured before it is claimed.
- Stable rule ids so projects can suppress a rule with a comment `usher-disable-next-line video-description-track`.

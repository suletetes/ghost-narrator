# Design: Usher CLI, hook and Power

**Version:** 0.1
**Status:** Pre-alpha. Design only.
**Parent design:** `.kiro/specs/ghost-narrator/design.md`.

## 1. Pieces

| Piece | Location | Role |
|---|---|---|
| CLI | `apps/usher/src/cli.ts`, bin `usher` | Parse arguments, walk files, print findings, set exit code |
| Rules | `apps/usher/src/rules/videoDescriptionTrack.ts` | The one rule in release 1 |
| Parsers | `apps/usher/src/parse/{html,jsx}.ts` | Locate `<video>` and child `<track>` nodes with positions |
| Reporter | `apps/usher/src/report.ts` | Text and JSON output |
| Hook | `.kiro/hooks/video-without-descriptions-lint.kiro.hook` | Exists. Prompt says Planned until the CLI lands |
| Power | `apps/usher/power/` | Kiro Power docs: install, run, interpret, limits |

## 2. Parsing

- HTML: parse with `parse5` using source locations. Markdown is not scanned in this release, because REQ-USH-001 names HTML, JSX and TSX only.
- JSX and TSX: parse with the TypeScript compiler API (`ts.createSourceFile`) and walk `JsxElement` and `JsxSelfClosingElement` nodes. No code from the file is executed.
- A `<video>` element is a finding unless one of its descendant `<track>` elements has `kind="descriptions"` as a string literal, or the video has a non-empty `data-usher-alt` marker (AC-USH-4). `aria-describedby` is not an alternative.
- Spread attributes and non-literal `kind` values produce an "unknown" finding with severity `info`, not a failure, because the rule cannot prove either way.

## 3. Rule

| Field | Value |
|---|---|
| id | `video-description-track` |
| severity | `error` when no track and no alternative, `info` when unknown, `note` when an alternative exists |
| message | `video has no <track kind="descriptions"> and no documented alternative` |
| hint | `Add <track kind="descriptions" src="..."> and a playback fallback, because browsers do not natively support it (W3C H96). Ghost Narrator can produce the WebVTT file.` |

The rule reports markup facts. The hint is advice and does not assert that the page fails any criterion.

## 4. CLI

```text
usher lint [paths...] [--json] [--ext html,jsx,tsx] [--ignore <glob>]
```

- Default paths: current directory. Default ignores: `node_modules`, `.next`, `dist`, `.git`.
- Output (text): `path:line:col  error  video-description-track  message`, then the hint on the next line.
- Exit codes: 0 clean, 1 findings of severity `error`, 2 usage error or unreadable file (AC-USH-6).
- A file that cannot be parsed is skipped and reported as a `parse-error` finding with severity `info`. That finding does not change the exit code (AC-USH-12).
- Suppression: the comment `usher-disable-next-line video-description-track` on the line before the element. In HTML the form is `<!-- usher-disable-next-line video-description-track -->`. In JSX and TSX the form is `{/* usher-disable-next-line video-description-track */}`.
- `data-usher-alt` accepts any non-empty value. The CLI prints the value and does not check that the alternative exists (AC-USH-4).

## 5. Hook and Power

The hook already exists and says Planned. When UC-T03 lands, UC-T06 changes the prompt to call `npx usher lint <changed file>` and report the output verbatim. The hook never invents a run.

The Power directory holds `POWER.md` (what it does, how to install, how to read output, limits) and a steering file telling agents to run the CLI before claiming a page has descriptions. It states that a present track does not prove the description is good.

## 6. Testing

| Layer | Approach |
|---|---|
| Rule | Table tests over small HTML and JSX snippets for AC-USH-1 to AC-USH-5 |
| CLI | Run against a temp directory, assert exit codes and JSON shape (AC-USH-6, AC-USH-7) |
| No-write | Hash files before and after, assert equal (AC-USH-8) |
| Wording | Assert output never contains the forbidden claim words (AC-USH-9) |

## 7. Risks

| Risk | Mitigation |
|---|---|
| Template languages the parsers cannot read | Document supported extensions. Unknown files are skipped, not guessed |
| False positives on videos with a documented alternative elsewhere | `info` and `note` severities, suppression comment |
| Users read a clean run as conformance | AC-USH-9 wording and the Power limits section |

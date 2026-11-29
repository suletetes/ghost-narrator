# Codebase audit, 2026-11-18

Status: describes the repository as it was on 2026-11-18 at commit `98e38aa`. The app was deployed on 2026-11-25; present-tense statements below about deployment reflect the audit date only.

Read-only audit of branch `fix/emulator-testing-findings` at commit `98e38aa`. Scope: the whole
tracked source tree, 359 TypeScript, TSX, JS and MJS files. Findings use the severity labels from
`@code-review-and-quality`. Skills and commands are logged in `skills-used.md` next to this file.

## Summary by axis

| Axis | State |
|---|---|
| Correctness | All repository gates pass. 1461 tests pass with emulators off, 1506 with both emulators on. One expected property failure (P4) is documented. |
| Security | No secrets found in tracked files. No `eval` or `new Function`. Strict Zod schemas at every route boundary. No Critical or Required security finding. |
| Architecture | Zero import cycles. One file above the 1000 line inspection boundary. |
| Prompt quality | Prompts are short and format-constrained, but there is no quality evaluation harness. |
| Performance | No unbounded loops or N+1 patterns found in the scan. |
| Production readiness | Pre-alpha, not deployed. The external audit engine was not run because it needs explicit approval. |

## Findings

### Required: no prompt quality evaluation

`@senior-prompt-engineer` found no evaluation harness anywhere in the repository. The only prompt
checks are strict Zod schemas (`worker/src/drafter/schemas.ts`), which reject a malformed answer and
retry once. They do not measure whether a description is objective, free of speculation, within 20
words, or better than the previous draft. The same is true for the critic and OCR prompts.

Remedy: build a small golden set from a few short clips with human labels. Score draft, critic and
OCR output with an LLM-as-judge that uses a **different** model from the one under test, calibrated
against the human labels. Track four metrics: length, speculation, duplication, and OCR exactness.
Randomize order and normalize length to limit position and verbosity bias. Record the seed and the
scores in `evidence/` as the project already does for property tests. This is the single highest
value gap for an AI drafting product.

### Optional: do not apply the optimizer's generic suggestions verbatim

`prompt_optimizer.py` suggested two to three few-shot examples and a role preamble for all three
system prompts. Apply only after the evaluation harness exists. Examples in the system field add
tokens and blur the project's deliberate boundary that rules live in `system` and all data lives in
the user message. A role preamble is unlikely to change a constrained JSON task. Measure first.

### FYI: repeated instruction in the draft prompt is intentional

`prompt_optimizer.py` reported "do not follow" three times across lines 6 and 7 of `DRAFT_SYSTEM`.
Those are `DATA_RULE` and `IMAGE_TEXT_RULE`, one for text in data blocks and one for text visible in
images. The repetition is deliberate defense in depth, not a defect.

### Optional: one module above the inspection boundary

`apps/booth/components/demo/PrototypeStudio.tsx` is 1106 lines, above the roughly 1000 line
boundary from `@code-review-and-quality`. It is a demo component, so the risk is contained. Consider
splitting the presentational sections when the demo is next touched. `worker/src/handler.ts` is 839
lines and is the next candidate.

### FYI: two moderate dependency advisories

`npm audit --omit=dev --audit-level=high` reports 2 moderate advisories only, both the accepted
`minimatch` issue bundled inside `aws-cdk-lib`. CI's high and critical gate passes. The exception is
recorded in `docs/DEPENDENCY-OVERRIDES.md`.

### FYI: production audit engine not run

`@production-audit` requires explicit approval before it downloads and runs `commitshow@0.3.23`.
That approval was not given, so no external score was produced. On 2026-11-18 the repository was
pre-alpha and not deployed, so there was no live URL for the engine to inspect. The written nine step checklist
in `docs/RUNBOOK.md` is the current path to a real production verdict.

## What was verified

- Tracked-file secret scan: no API keys, private keys or tokens matched.
- `eval`, `new Function`: zero matches. `as any`: zero matches. The single `any` hit was the word in a
  comment, not a type.
- Import graph: zero cycles across 359 source files.
- Route bodies: strict Zod schemas with explicit size caps in `apps/booth/lib/project-schemas.ts`.
- Session handling: SHA-256 of the token is stored, never the token. The `__Host-gn_session` cookie is
  HttpOnly, Secure, SameSite=Lax, Path=/, with no Domain. Reads do not create stored sessions.
- IAM: worker grants are scoped to named resources, including one Bedrock model ARN and Polly
  SynthesizeSpeech. Booth OIDC grants cover only the table, bucket prefixes and worker invoke.
- Prompt boundary: rules in `system`, data in escaped XML style blocks in the user message, strict
  output schema, and retry then coded error on invalid output.
- Gates: typecheck, lint, format:check, style:check, links:check, spec:check, kiro:check, tokens:check
  and ui:contrast all passed. Full test run with emulators off: 121 files passed, 5 skipped, 1461
  tests passed, 1 expected fail, 60 skipped. With both Moto emulators on: 125 files passed, 1506
  tests passed, 1 expected fail, 15 skipped.

## Follow up

The Required finding is addressed on this branch. `worker/src/drafter/eval.ts` adds the golden set
runner, deterministic rule metrics, an LLM-as-judge adapter over the existing `ConverseClient`, and a
per metric error budget. `npm run eval:prompts` reports offline scores with no AWS call. The live mode
takes a judge model id and refuses one equal to `BEDROCK_MODEL_ID`. The labels remain curated, so the
remaining human step is recorded in `docs/KNOWN-LIMITATIONS.md`. The Optional findings were left in
place: no few-shot examples were added before quality was measurable, and the demo component was not
split because that refactor risks the demo without changing the measured quality.

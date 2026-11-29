# Testing

**Status:** Test tooling is in place. Repository gate tests exist. Core tests exist for the scheduler and the WebVTT codec (`core/test/scheduler.test.ts`, `core/test/webvtt.test.ts`). The ten property tests are in `core/test/properties.test.ts`. P4 passes as a normal property; the speech-span set change is kept as a hand-written regression case (ADR 0014).

## Commands

| Command | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript across all workspaces |
| `npm test` | Vitest, single run |
| `npm run style:check` | Fails on em dashes, en dashes used as dashes, and banned filler phrases |
| `npm run kiro:check` | Fails if `.kiro` is missing or gitignored |
| `npm run spec:check` | Fails on duplicate or undefined REQ ids, requirements missing from the traceability table, weasel words and missing SHALL, SHOULD or MAY |
| `npm run links:check` | Fails on a relative Markdown link to a missing file or an anchor with no matching heading. External links are counted, not fetched |
| `npm run ui:contrast` | Computes WCAG contrast for every declared token pair in the dark and light themes. Text 4.5, boundaries, focus and graphics 3. Design tokens only, not the running page |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier check |
| `npm run test:props` | Runs P1, P2 and P7 at 10,000 runs each with seed 20261113 (`FC_NUM_RUNS` and `FC_SEED` are set in `scripts/run-props.mjs`). Gate G4 uses it |
| `npm run eval:prompts` | Scores the recorded answers in the golden set with deterministic rules. No AWS call. `--live --judge-model <id>` uses a different Bedrock model as judge |

## Layers

| Layer | Tool | Scope | Status |
|---|---|---|---|
| Unit | Vitest | core functions, codec, lifecycle | Built: `core/test/*.test.ts` |
| Property | fast-check | ten properties P1 to P10 | Built in `core/test/properties.test.ts`. P4 passes as a normal property with a regression case for the speech-span deviation (ADR 0014) |
| Interface | Vitest with fakes | `VisionDrafter`, `CueMeasurer`, `ProjectRepository` | Built: `worker/test/` and `apps/booth/test/` |
| AWS emulator | Vitest with Moto | Booth storage and repository, worker S3 and DynamoDB adapters | Built: `apps/booth/test/emulator-*.test.ts` and `worker/test/emulator-adapters.test.ts`. Skipped when `AWS_ENDPOINT_URL` is unset |
| Extended emulator | Vitest with an extended Moto server | Bedrock Converse, Lambda invoke through the Booth caller, presigned URL expiry | Built: `worker/test/emulator-extensions.test.ts`. Skipped when `AWS_EXTENDED_ENDPOINT_URL` is unset |
| Worker | Vitest with ffmpeg on tiny generated clips | shots, speech map, title cards | Built: `worker/test/ffmpeg.binary.test.ts`. Skipped with a stated reason when ffmpeg or ffprobe is not on PATH |
| Component | Testing Library, axe | studio | Built: `apps/booth/test/*.test.tsx`. Axe checks run in `apps/booth/e2e` |
| End to end | Playwright | keyboard flow, demo mode | Built: 20 tests in `apps/booth/e2e` against a mocked API (`evidence/a11y/README.md`) |

## Local AWS emulator

The Booth and Worker have integration suites that run against [Moto](https://github.com/getmoto/moto), not LocalStack. They skip when `AWS_ENDPOINT_URL` is unset, so `npm test` needs no server.

Start the server with dummy credentials:

```bash
python -m pip install "moto[server]"
python -m moto.server -H 127.0.0.1 -p 5000
```

Set `AWS_ENDPOINT_URL=http://127.0.0.1:5000`, `AWS_ACCESS_KEY_ID=test` and `AWS_SECRET_ACCESS_KEY=test`, then run `npm test`. The support helpers refuse any host other than 127.0.0.1 and any key other than `test`, so a run cannot reach real AWS.

| Suite | Covers |
|---|---|
| `apps/booth/test/emulator-dynamo.test.ts` | Booth repository: versioned writes, decisions, counters, delete path, production factory |
| `apps/booth/test/emulator-s3.test.ts` | Booth storage: presigned links, prefix delete across pages, production factory |
| `worker/test/emulator-adapters.test.ts` | Worker S3 store, DynamoDB adapters, shared keys with the Booth, Polly and Bedrock InvokeModel over HTTP/1.1 |

Moto 5.2.5 limits found on 2026-11-17:

- Polly and Bedrock Runtime advertise HTTP/2 in the AWS SDK endpoint rules. Moto serves HTTP/1.1 only, so those clients fail with `ERR_HTTP2_ERROR` unless they pass `NodeHttpHandler`. The emulator tests do this; production clients keep the SDK default.
- Moto does not expire presigned URLs, has no Bedrock `Converse` action and cannot execute Lambda code from its Docker images. Those images (`lambci/lambda:<runtime>`) were removed from Docker Hub.
- DynamoDB enforces the real 400 KB item limit, so large artifacts stay in S3 as designed.
- A missing Lambda function name still returns a reply in the no-Docker backend. Error handling for that case stays in `worker/test/worker-caller.test.ts` with fakes.

### Extended Moto server

Three paths above are exercised over HTTP by `scripts/moto-test-server.py`, a test-only Moto 5.2.5 launcher with small patches. It adds a Converse response that echoes the last user text, rejects expired presigned GET and HEAD requests, and uses Moto's no-Docker Lambda backend with a reply in the shape the Booth parses. It also creates the IAM role the test uses at startup.

```bash
python scripts/moto-test-server.py --host 127.0.0.1 --port 5001
```

Set `AWS_EXTENDED_ENDPOINT_URL=http://127.0.0.1:5001` together with the dummy credentials, then run `npm test`. The extended suite uses the real worker `converseClientFrom`, the Booth `lambdaCaller` and the Booth `s3Storage`, so the SDK serialization and the adapter parsing are exercised, not just replaced.

This is still not a live AWS run. The Lambda stub does not execute function code, the Converse stub does not call a model, and the expiry check is added by the launcher. A real account is the only way to verify IAM, throttling, model behavior and cost. The smoke checklist in `docs/RUNBOOK.md` lists what to check there.

## Prompt evaluation

The strict Zod schemas prove that a model answer parses. They do not prove that a description is
objective, within the 20 word cue limit, distinct from its neighbors, or that OCR read the card
exactly. `worker/src/drafter/eval.ts` adds that measurement:

- `GoldenCase` records one answer from the model under test with reference labels and a note. Nine
  cases cover draft, critic and OCR in `worker/src/drafter/eval-golden.ts`.
- `ruleScores` computes length, speculation, duplication and OCR exactness without an AWS call. It is
  a heuristic for wiring checks and for the offline report, not a quality verdict.
- `judgeWithClient` uses the same `ConverseClient` as the drafter, with rules in `system` and escaped
  data in the user message. It parses strict JSON and rejects extra keys.
- `evaluate` compares judge scores with the reference labels. A per metric mean absolute error above
  2, or any single case more than 2 away, fails the run and names the case and metric.

Run the offline report with `npm run eval:prompts`. For a real verdict use a judge model that differs
from the one under test:

```bash
node scripts/run-eval.mjs --live --judge-model <judge-model-id>
```

The script refuses a judge model equal to `BEDROCK_MODEL_ID`, so a model does not grade its own
output. It needs AWS credentials and incurs a model call.

The labels in the golden set were curated from the documented rules during the 2026-11-18 audit.
They are **not** human labels yet. Replace `expected` with scores from a describer before treating a
passing run as a quality gate. Randomize the case order and calibrate the judge against those human
labels, following the LLM-as-judge guidance in the `@senior-prompt-engineer` skill.

## The ten properties

1. No two scheduled blocks overlap. (REQ-SCH-002, REQ-PRD-004)
2. Every standard cue lies fully inside a gap with at least the margin on both sides. (REQ-SCH-003, REQ-SCH-005)
3. Cue order matches shot order. (REQ-SCH-004)
4. Enlarging a gap never turns a placed cue into an unplaced one. (REQ-SCH-011)
5. Scheduling twice gives the same result. (REQ-SCH-006)
6. Total extended pause time stays under budget and each pause stays under its maximum. (REQ-SCH-008, REQ-SCH-009)
7. WebVTT serialize then parse round-trips to millisecond precision. (REQ-EXP-001, REQ-EXP-002, REQ-EXP-008)
8. Shortening a cue never makes a feasible schedule infeasible. (REQ-SCH-012)
9. Rejected or draft cues never appear in the schedule or in any export. (REQ-SCH-010, REQ-EXP-004, REQ-PRD-003)
10. Exports contain exactly the approved and extended cues. (REQ-EXP-001, REQ-EXP-003, REQ-REV-007)

Definitions and fast-check plans: umbrella design section 7, repeated verbatim in the `projectionist-core` design section 5. `npm run spec:check` fails if the copies drift.

## Rules

- AWS is faked at the interface boundary, never inside the interface.
- No test is written to pass trivially. A skipped test states why.
- A property failure is recorded with its seed in `evidence/pbt/`, with the fix, only when it happened.
- Gate G4 needs P1, P2 and P7 at 10,000 runs each (`docs/GATE.md`).
- Do not lower a threshold to make a test pass.

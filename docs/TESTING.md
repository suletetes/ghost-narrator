# Testing

Ghost Narrator has 1735 passing tests across seven layers, 10 property tests each run at 10,000 iterations with a fixed seed, and a full E2E sweep across Chromium, Firefox and WebKit at desktop and mobile sizes.

## Commands

| Command | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript across all workspaces |
| `npm test` | Vitest, single run |
| `npm run test:props` | 10 properties at 10,000 runs each, seed 20261113 |
| `npm run style:check` | Fails on em dashes, en dashes used as dashes, and banned filler phrases |
| `npm run kiro:check` | Fails if `.kiro` is missing or gitignored |
| `npm run spec:check` | Fails on duplicate or undefined REQ ids, requirements missing from traceability, weasel words, missing SHALL/SHOULD/MAY |
| `npm run links:check` | Fails on a relative Markdown link to a missing file or anchor. External links are counted, not fetched |
| `npm run ui:contrast` | WCAG contrast for every declared token pair in both themes. 68 pairs, 0 failing |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier check |
| `npm run eval:prompts` | Scores the recorded golden set with deterministic rules. No AWS call. `--live --judge-model <id>` uses a different Bedrock model as judge |

## Test layers

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | Core functions, codec, lifecycle |
| Property | fast-check | Ten properties P1 to P10 |
| Interface | Vitest with fakes | `VisionDrafter`, `CueMeasurer`, `ProjectRepository` |
| AWS emulator | Vitest with Moto | Booth storage and repository, worker S3 and DynamoDB adapters |
| Extended emulator | Vitest with extended Moto server | Bedrock Converse, Lambda invoke, presigned URL expiry |
| Worker | Vitest with ffmpeg on generated clips | Shots, speech map, title cards |
| Component | Testing Library, axe | Studio components |
| E2E | Playwright | Keyboard flow, demo mode, three browser engines at desktop and mobile |

## The ten properties

Defined in `.kiro/specs/ghost-narrator/design.md` section 7. `npm run spec:check` fails if the definitions drift between the umbrella spec and the `projectionist-core` spec.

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

Property P4 failed under the original greedy scheduler. fast-check found the counterexample in a few hundred runs. The seed and shrunk counterexample are recorded in `evidence/pbt/`. The fix is an exact dynamic program (ADR 0014). No test was softened or deleted.

## Local AWS emulator

The Booth and Worker integration suites run against [Moto](https://github.com/getmoto/moto), not LocalStack. They skip automatically when `AWS_ENDPOINT_URL` is unset, so `npm test` needs no server.

```bash
python -m pip install -r scripts/requirements-test.txt
python -m moto.server -H 127.0.0.1 -p 5000
```

Set `AWS_ENDPOINT_URL=http://127.0.0.1:5000`, `AWS_ACCESS_KEY_ID=test` and `AWS_SECRET_ACCESS_KEY=test`, then run `npm test`. The helpers refuse any host other than 127.0.0.1 and any key other than `test`, so a run cannot reach real AWS.

| Suite | Covers |
|---|---|
| `apps/booth/test/emulator-dynamo.test.ts` | Versioned writes, decisions, counters, delete path |
| `apps/booth/test/emulator-s3.test.ts` | Presigned links, prefix delete across pages |
| `worker/test/emulator-adapters.test.ts` | Worker S3 store, DynamoDB adapters, Polly and Bedrock over HTTP/1.1 |

The extended Moto server (`scripts/moto-test-server.py`) adds Bedrock Converse, Lambda invoke, and presigned URL expiry over HTTP so the full SDK serialization and adapter parsing paths are exercised.

## Prompt evaluation

`worker/src/drafter/eval.ts` measures draft, critic and OCR answers against a golden set without an AWS call:

- `ruleScores` checks length, speculation, duplication and OCR exactness deterministically.
- `judgeWithClient` uses a separate Bedrock model as judge. The script refuses to let a model judge its own output.
- `evaluate` compares judge scores against reference labels and fails when any metric error exceeds the threshold.

Run the offline report: `npm run eval:prompts`. For a live verdict: `node scripts/run-eval.mjs --live --judge-model <id>`.

## Rules

- AWS is faked at the interface boundary, never inside the interface.
- No test is written to pass trivially. A skipped test states why.
- A property failure is recorded with its seed in `evidence/pbt/`, alongside the fix. It is never papered over.
- Gate G4 requires P1, P2 and P7 at 10,000 runs each.
- No threshold is lowered to make a test pass.

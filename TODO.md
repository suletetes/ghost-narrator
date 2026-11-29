# TODO

This file lists what is still open for Ghost Narrator, and who needs to act on each item. Update it when an item closes.

Current state: the project is deployed at `https://ghost-narrator.vercel.app` (2026-11-25, owner item T-033 closed). Six CDK stacks, the worker image and the DynamoDB/S3 resources are live; Bedrock uses the account 4226 key. The Frankenstein category is locked in ADR 0016, and ADR 0014 option 1 stands. The 2026-11-13 gate date has passed; G4 passes and G1, G2, G3, G5, G6 and G7 still need evidence or a decision. See `docs/GATE.md`, `decision.md` and `evidence/gate/BROWSER-SWEEP.md`.

## Owner

- **Spec drift (closed 2026-11-18).** The amendment adding `CueProvenance`, the `"flag"` action and `Decision.idempotencyKey` to `design.md` section 3 is on this branch as commit `729763e`, and `npm run spec:check` passes. The owner confirmed the amendment. No code change was needed.
- **Spec amendment for option A (closed 2026-11-18).** The owner confirmed option 1 from ADR 0014, so no spec amendment is made. The 2026-11-21 audit fix amended REQ-SCH-011 to the count property (ADR 0014). P4 passes as a normal test in `core/test/properties.test.ts`, with the speech-span regression case kept.
- **Wording in the P10 row.** The two design files differ by "projectionist-core design section 6" against "section 6". The N-18 test normalizes that phrase. The owner may align the wording.
- **Format check on raw evidence (closed).** `evidence/gate/` is excluded in `.prettierignore`, and `npm run format:check` exits 0.
- **Gate results in `docs/GATE.md`.** Still open:
  - G1: a 60 to 90 second clip goes from video file to WebVTT in under 5 minutes.
  - G2: at least 20 cues rated by a person. At least 60% usable as written, at most 15% wrong or misleading.
  - G3: at least 90% of words exact on at least 8 title cards.
  - G7: messages sent to at least 3 blind or low-vision contacts.
  - G6 (cost per video minute) comes from the G1 run.
  - G4 has a Result and no Pass value. The run was not seeded in the gate log, and the 2026-11-13 `test:props` log has seed 20261113.
- **Final build decision on 2026-11-13.** Record it in the Decision row of `docs/GATE.md`, with date and evidence.
- **Gate decision for manual items T-013 to T-016 and T-018.** Record it in `docs/GATE.md`, or give a written waiver. Evidence paths are listed in the FEAT-001 findings.

## Owner decisions on 2026-11-18

- **Live AWS run approved.** Closed the gates with real evidence: $25 and $50 budgets first, then the five stacks, the worker image from a pinned ffmpeg digest, and one 60 to 90 second clip. G1, G3 and G6 get evidence from that run. The owner rates at least 20 cues for G2 and sends three messages for G7. Teardown after 2027-01-29.
- **Category: Frankenstein.** Changed on 2026-11-25 by ADR 0016, which supersedes the Resurrection choice in ADR 0011. Recorded in decision D-013.
- **ADRs 0010 to 0013 accepted.** 0010 records the gate rule, with the final decision in a later ADR. D-004, D-005 and D-009 now point at ADRs 0014 and 0015. D-006 and D-007 stay open.
- **Test-only e2e switches approved in principle.** The implementation must use a new variable, refuse to start in production when it is set, and add a test for that refusal. The existing `BOOTH_MOCK` cannot be reused because it is `NODE_ENV` gated and disabled by `S3_BUCKET`.
- **Export page player approved.** Reuse the studio `ListenMode` and `Player` so REQ-EXP-007 is met. The export page keeps its H96 explanation.
- **Deferred deliberately.** No few-shot examples or role preamble until the golden labels are reviewed by a person. No split of `PrototypeStudio.tsx`. The CDK minimatch advisory stays an accepted exception.
- **Sourced facts re-fetched on 2026-11-18.** All five still read the same, and the Retrieved dates in `requirements.md` section 0.2 were updated.

## Audit of 2026-11-15

Findings, fixes and open items are in `docs/AUDIT-2026-11-15.md`, including a follow-up table for O-01 to O-10. Still open for the owner: set `BOOTH_ORIGINS` to the production origin (O-02), fix or remove the 51 requirement rows whose planned path changed and update the per-task notes in the five `tasks.md` files (O-05), wait for a CDK release that bundles a patched minimatch (O-04), record the demo bundle and run the live gates with AWS access (O-09, O-10). D-010 is closed: source videos and exports expire after 30 days.

## System correctness pass (2026-11-16)

Fixes are listed in `docs/AUDIT-2026-11-15.md`, section "System correctness pass". Owner steps before the fixes can work on a real account (`docs/deploy.md`):

- Turn on Vercel OIDC Federation (Team issuer), then synth and deploy with `-c VERCEL_TEAM_SLUG=... -c VERCEL_PROJECT_NAME=...`.
- Set `AWS_ROLE_ARN` (the `BoothRoleArn` output) and `AWS_REGION` in Vercel. Set `INVITE_CODE` to at least 16 characters.
- Bedrock access is closed with the account 4226 API key in the Lambda environment. Do not enable Nova Lite in account 8207. Push the worker image when code changes (or run `.github/workflows/deploy-worker.yml` after setting its variables).
- Live checks: analysis runs end to end and the CSP header on the deployed URL are verified (`evidence/gate/BROWSER-SWEEP.md`). A failed run landing in `WorkerFailureQueue` is not recorded.

Closed in the follow-up on the same branch (2026-11-16):

- The session token rotates when a visitor becomes a describer. The session id and owned projects stay.
- The session cookie is `__Host-gn_session`. Existing `gn_session` cookies are ignored, so their holders start as new visitors.
- In production, style elements need the nonce. Only style attributes are allowed inline (`style-src-attr`). A browser test refuses a style element without the nonce.
- The routes that wait on the worker set `maxDuration = 300` (the Vercel Hobby maximum), and the worker call stops at 280 s with a coded error.
- `artifacts/<id>.json` expires after 30 days. A resume whose artifacts are gone starts from the first stage.
- `readProject` returns `scheduleError` next to a null schedule, and the studio shows it.

No Low item is left open. The OIDC, role, region, invite and worker-image steps above were completed in the 2026-11-25 deploy. Only the unrecorded failure-queue check remains.

## Code and spec work (FEAT-001)

Done: Steps 0 to 17 of FEAT-001 are implemented and committed. FEAT-001 is not marked completed, because `spec:check` fails (see the spec drift item).

Remaining work is owner-side:

- The spec drift and the option A amendment above.
- The format check on the raw evidence file above.
- The gate items above.

Other open items:

- The stale `ghost-narrator-ui/STITCH_PROMPT.md` item was closed on 2026-11-18. Commit `55d110a` removed that folder, so there is no file to align.
- The exact dynamic program (algorithm 2) is slower than the greedy scheduler was. P1, P2 and P7 at 10000 runs take about 2.5 s each, under the 5 s default timeout. Re-check on the gate machine (`evidence/pbt/2026-11-13-algorithm2-timing-and-p4.md`).
- `exportApprovedVtt` (`apps/booth/src/review.ts:119`) writes approved cues without pauses. No UI or route calls it. Its only caller is its test (`apps/booth/src/review.test.ts`). The demo prototype studio (`apps/booth/components/demo/PrototypeStudio.tsx`) imports other functions from that file, not `exportApprovedVtt`, and has no export control. It only shows a "Ready to export" status. The studio export route uses core's `buildExport` through `exportProject` (`apps/booth/lib/export.ts`). Adding a demo export control that includes pauses is Booth work (BS-T tasks).
- FEAT-002 to FEAT-005 are built on disk. The remaining work is live verification and the gate decision, not new code. The old "pending" status was stale on 2026-11-18.

## Booth browser journeys and open Booth work (FEAT-003)

- **Test-only switches for end-to-end journeys (approved 2026-11-18, not yet implemented).** The four browser journeys still answer `/api` in the test. The Booth needs an in-memory upload store and a fake drafter behind a new variable, with a hard refusal to start in production when it is set. A test must cover that refusal. The existing `BOOTH_MOCK` cannot be reused for this.
- **Real keyboard pass and screen reader pass** for the create, review, schedule and export journeys. Owner items (T-032). Command palette, review keys and player keys were driven in the live app and mobile reflow was checked in three engines, but a full Tab order and a screen reader pass are not recorded.
- **Worker output to the timeline** (T-025): after each analysis run, the Lambda entry point (`worker/src/lambda.ts`) publishes the cues and the timeline to the Booth table through `publishArtifacts` (`worker/src/publish.ts`). Live runs are recorded in `evidence/gate/BROWSER-SWEEP.md` and the studio showed the cues and timeline after analysis.
- **Shortening action route** (REQ-CRT-003): `apps/booth/app/api/projects/[id]/cues/[cueId]/shorten/route.ts` exists and sends a `shorten` event to the worker (`apps/booth/lib/shorten.ts`). Its test is `apps/booth/test/shorten-route.test.ts`. No live model call is recorded.
- **Export page player:** the studio `ListenMode` and `Player` are mounted on the export page through "Listen to the described track"; REQ-EXP-007 is met and the H96 explanation stays on the page.
- **Audio mix:** the worker handles `mix` events (`worker/src/lambda.ts`, runner in `worker/src/mix.ts`) and builds the ffmpeg arguments in `worker/src/ffmpeg/mix.ts`. A live mix was exported as M4A and decoded to confirm non-silent audio (`evidence/gate/BROWSER-SWEEP.md`).
- **Demo bundle (T-026, owner):** AC-DEMO-2 and AC-DEMO-3 wait for the recorded bundle.

# TODO

This file lists what is still open for Ghost Narrator, and who needs to act on each item. Update it when an item closes.

Current state: no gate waiver is recorded in `docs/GATE.md`. The owner has not recorded a build decision. The gate's final decision is due on 2026-11-13.

## Owner

- **Spec drift (review the audit change).** `npm run spec:check` failed on `main` because `design.md` section 3 lacked `CueProvenance`, the `"flag"` action and `Decision.idempotencyKey`. Branch `audit/full-system-audit` amends section 3 to match `core/src/index.ts`, and `spec:check` passes there. Confirm the amendment, or decide to change the code instead. The earlier list of four types (ReadAloud, UnplacedReason, DecisionAction, Decision) is out of date: the checker no longer reports ReadAloud or UnplacedReason.
- **Spec amendment for option A (ADR 0014).** Add the new REQ id for the count property and restate REQ-SCH-011. Update P4 in both design files to match. Until then, REQ-SCH-011 is not met as written, and P4 is an expected failure in `core/test/properties.test.ts`.
- **Wording in the P10 row.** The two design files differ by "projectionist-core design section 6" against "section 6". The N-18 test normalizes that phrase. The owner may align the wording.
- **Format check on raw evidence.** Done in code: `evidence/gate/` is excluded in `.prettierignore`. The workflow applied this, and the owner has not confirmed it. `npm run format:check` exits 0.
- **Gate results in `docs/GATE.md`.** Still open:
  - G1: a 60 to 90 second clip goes from video file to WebVTT in under 5 minutes.
  - G2: at least 20 cues rated by a person. At least 60% usable as written, at most 15% wrong or misleading.
  - G3: at least 90% of words exact on at least 8 title cards.
  - G7: messages sent to at least 3 blind or low-vision contacts.
  - G6 (cost per video minute) comes from the G1 run.
  - G4 has a Result and no Pass value. The run was not seeded in the gate log, and the 2026-11-13 `test:props` log has seed 20261113.
- **Final build decision on 2026-11-13.** Record it in the Decision row of `docs/GATE.md`, with date and evidence.
- **Gate decision for manual items T-013 to T-016 and T-018.** Record it in `docs/GATE.md`, or give a written waiver. Evidence paths are listed in the FEAT-001 findings.

## Audit of 2026-11-15

Findings, fixes and open items are in `docs/AUDIT-2026-11-15.md`, including a follow-up table for O-01 to O-10. Still open for the owner: set `BOOTH_ORIGINS` to the production origin (O-02), decide retention for the source video and exports (O-01, D-010), fix or remove the 51 requirement rows whose planned path changed and update the per-task notes in the five `tasks.md` files (O-05), wait for a CDK release that bundles a patched minimatch (O-04), record the demo bundle and run the live gates with AWS access (O-09, O-10).

## System correctness pass (2026-11-16)

Fixes are listed in `docs/AUDIT-2026-11-15.md`, section "System correctness pass". Owner steps before the fixes can work on a real account (`docs/deploy.md`):

- Turn on Vercel OIDC Federation (Team issuer), then synth and deploy with `-c VERCEL_TEAM_SLUG=... -c VERCEL_PROJECT_NAME=...`.
- Set `AWS_ROLE_ARN` (the `BoothRoleArn` output) and `AWS_REGION` in Vercel. Set `INVITE_CODE` to at least 16 characters.
- Enable Bedrock model access for the chosen model in the stack region, and push the worker image (or run `.github/workflows/deploy-worker.yml` after setting its variables).
- Live checks: one analysis run end to end, the CSP header on the deployed URL, a failed run landing in `WorkerFailureQueue`.

Closed in the follow-up on the same branch (2026-11-16):

- The session token rotates when a visitor becomes a describer. The session id and owned projects stay.
- The session cookie is `__Host-gn_session`. Existing `gn_session` cookies are ignored, so their holders start as new visitors.
- In production, style elements need the nonce. Only style attributes are allowed inline (`style-src-attr`). A browser test refuses a style element without the nonce.
- The routes that wait on the worker set `maxDuration = 300` (the Vercel Hobby maximum), and the worker call stops at 280 s with a coded error.
- `artifacts/<id>.json` expires after 30 days. A resume whose artifacts are gone starts from the first stage.
- `readProject` returns `scheduleError` next to a null schedule, and the studio shows it.

No Low item is left open. The owner steps above stay open until a deploy.

## Code and spec work (FEAT-001)

Done: Steps 0 to 17 of FEAT-001 are implemented and committed. FEAT-001 is not marked completed, because `spec:check` fails (see the spec drift item).

Remaining work is owner-side:

- The spec drift and the option A amendment above.
- The format check on the raw evidence file above.
- The gate items above.

Other open items:

- `ghost-narrator-ui/STITCH_PROMPT.md` still mentions the command palette or the Shift+A dialog outside the keyboard table, at lines 302, 337, 355 and 461. Align them with `ghost-narrator-ui/ui.md` section 16.
- The exact dynamic program (algorithm 2) is slower than the greedy scheduler was. P1, P2 and P7 at 10000 runs take about 2.5 s each, under the 5 s default timeout. Re-check on the gate machine (`evidence/pbt/2026-11-13-algorithm2-timing-and-p4.md`).
- `exportApprovedVtt` (`apps/booth/src/review.ts:119`) writes approved cues without pauses. No UI or route calls it. Its only caller is its test (`apps/booth/src/review.test.ts`). The demo prototype studio (`apps/booth/components/demo/PrototypeStudio.tsx`) imports other functions from that file, not `exportApprovedVtt`, and has no export control. It only shows a "Ready to export" status. The studio export route uses core's `buildExport` through `exportProject` (`apps/booth/lib/export.ts`). Adding a demo export control that includes pauses is Booth work (BS-T tasks).
- FEAT-002 to FEAT-005 are pending. They depend on FEAT-001 being completed.

## Booth browser journeys and open Booth work (FEAT-003)

- **Approve test-only switches for end-to-end journeys (owner decision).** The four browser journeys (create, review, schedule, export) run now with the `/api` calls and the upload answered by the test (`apps/booth/e2e/journeys.spec.ts`). They do not run the real server. To run them through the server, the Booth needs an in-memory upload store and a fake drafter, enabled only by an environment variable that the test run sets. The production build must refuse to start with that variable set. Approve or decline. Until then, the browser gate for the server path stays open.
- **Real keyboard pass and screen reader pass** for the create, review, schedule and export journeys. Owner items (T-032). The browser run used focus and Enter, not a full Tab order.
- **Worker output to the timeline** (T-025): after each analysis run, the Lambda entry point (`worker/src/lambda.ts`) publishes the cues and the timeline to the Booth table through `publishArtifacts` (`worker/src/publish.ts`). No live run is recorded, so the studio timeline after a real analysis is not verified.
- **Shortening action route** (REQ-CRT-003): `apps/booth/app/api/projects/[id]/cues/[cueId]/shorten/route.ts` exists and sends a `shorten` event to the worker (`apps/booth/lib/shorten.ts`). Its test is `apps/booth/test/shorten-route.test.ts`. No live model call is recorded.
- **Export page player:** the export page does not mount the player. Listen mode in the studio does. Decide whether the export page needs it.
- **Audio mix:** the worker handles `mix` events (`worker/src/lambda.ts`, runner in `worker/src/mix.ts`) and builds the ffmpeg arguments in `worker/src/ffmpeg/mix.ts`. No real mix has run, and ffmpeg is not installed in this sandbox.
- **Demo bundle (T-026, owner):** AC-DEMO-2 and AC-DEMO-3 wait for the recorded bundle.

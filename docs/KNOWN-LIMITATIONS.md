# Known limitations

What is not done, not verified or deliberately limited today. Each item is also tracked in [`AUDIT.md`](AUDIT.md) or in the specs. Nothing here is hidden elsewhere.

## Not built

- **Live pipeline verified; human gates open.** Real clips have completed all eight stages through the deployed worker, with WebVTT, a pause sidecar and a decoded audio mix. Evidence is in `evidence/gate/BROWSER-SWEEP.md`. G1 still needs a person to approve cues and export with timings, G2 needs 20 human ratings, G3 needs owner confirmation and G5 needs owner confirmation of the recorded Bedrock call. Status per item is in `README.md`, `docs/GATE.md` and `decision.md`.
- **No Kiro hook or Crew runs are recorded.** `evidence/runs/` holds vendor price retrieval, `npm audit` before and after logs and script runs of the project checks. `evidence/pbt/` holds property-test logs, which are script runs. Script runs are not Kiro hook runs. A Kiro hook run needs Kiro IDE and a Crew run needs Kiro Crew, and neither runs in the environment that built this repository. The Booth footer points to `core/test/properties.test.ts` and shows no run count (`apps/booth/app/layout.tsx:34`). How to record real runs is in `evidence/HOW-TO-RECORD.md`.
- **Hook runs are not recorded.** `npm run usher:lint` (apps/usher/src/cli.ts) and `npm run validate:vtt` (core/src/webvtt/cli.ts) both exist. No Kiro hook run of either is recorded.
- **Booth screens are not checked against the design.** The studio routes exist under `/app` (see `apps/booth/README.md`). `apps/booth/app/globals.css` imports a synced copy of `tokens.css`, and `npm run tokens:check` fails if the copy drifts.
- **Timeline drag is not built.** The drag preview has no code in `apps/booth`. Core has no manual placement action. Decisions change in the review workspace: the studio renders `ReviewPanel` (`apps/booth/components/studio/StudioView.tsx:197`), and `ReviewPanel` posts approve, reject and edit actions to the cue transition route (`apps/booth/components/cues/ReviewPanel.tsx:65`).

## Kiro usage

- **Agents exist in two forms.** The Markdown role cards in `.kiro/agents/*.md` are advisory and run through the Crew workflow in `.kiro/crew.md`. Six `ghost-*.json` files beside them follow the [Kiro custom agent reference](https://kiro.dev/docs/custom-agents/configuration-reference/) and are checked by `scripts/check-agents.test.ts`. It is not verified that Kiro loads them, because Kiro cannot run here. The KiroCrew documentation folder was not read.
- **Hooks are `askAgent` prompts.** They ask an agent to run a check. They do not run the check themselves.

## Specs

- **7 of 233 requirements still contain more than one SHALL clause.** 49 compound requirements were split into 56 new ids (appended per area, no id renumbered). The 7 that remain restate one obligation twice and are listed with a rationale in `.kiro/specs/ghost-narrator/compound-allowlist.json`. `spec:check` fails on any other requirement with more than one SHALL.
- **Plan dates are static text.** The schedule assumes 2026-11-11 and a 2026-11-13 gate. The owner updates them.

## Cost

- **Verified 2026-11-12:** unit prices for Bedrock (Nova 2 Lite, Claude Haiku 4.5, Claude Sonnet 4.5 in `us-east-1`), Polly, Lambda, S3, DynamoDB, Fargate, Vercel Hobby and Pro, Supabase, and the new-account AWS credit. Sources and dates are in `docs/COST.md`, and the retrieval log is in `evidence/runs/2026-11-12-price-retrieval/`. Only `us-east-1` was read. Prices for any other Bedrock model or region are not stated.
- **Assumption:** workload sizes (tokens per shot, narration length, worker size) and every total built on them. The lean total of about $7 and the comfortable total of about $98 are modeled, not measured.
- **Not measured:** cost per video minute (gate G6).
- **Account plan:** the AWS Free plan closes the account 6 months after opening. Keeping the app online until 2027-01-29 may need a Paid plan.
- **Strategy notes** under `docs/strategy/` were removed in `b7200ef`. Cost figures now live in `docs/COST.md` with Verified and Assumption labels.

## Identity

The hackathon build has no user accounts. A session cookie (`__Host-gn_session`, stored as a SHA-256 hash) ties a project to one browser session, and a correct invite code makes that session a describer (`apps/booth/lib/session.ts`, `apps/booth/app/api/session/invite/route.ts`). The audit log names a session, not a person. The design in `.kiro/specs/ghost-narrator/design.md` section 9.1 is the reference for owner checks, and the owner check on the project routes is built.

## Accepted deviations

- **Worker run budget equals the Lambda timeout (FEAT-002).** `INVOCATION_TIMEOUT_MS` in `worker/src/handler.ts` is 900 000 ms, the same as the 900 s Lambda timeout in `infra/src/stacks/worker-stack.ts`. The worker therefore cannot write `E_RUN_TIMEOUT` itself before the platform stops it. The owner chose to keep this value. A budget of 840 000 ms would end runs that could finish between 840 s and 900 s. The Booth recovers a stopped run: a run with no write for 900 s is ended, and its running stage is marked `E_RUN_TIMEOUT` (`apps/booth/lib/analysis.ts`, rule N-11).

## Decisions pending

- **Video retention.** Uploaded source videos, exports and rendered cue audio are kept for the life of the project and are removed only when you delete the project (REQ-SEC-010, decision D-010, Assumption A-17). Frames, keyframes, the description cache and worker run artifacts are still regenerated on a 30-day S3 lifecycle rule. Cues, the schedule and the full audit log also stay until you delete the project. A new upload replaces the source video.
- **Bedrock model id.** Chosen: `amazon.nova-lite-v1:0`. It is read from `BEDROCK_MODEL_ID` in the deployed Lambda configuration; the account 4226 API key is supplied as `AWS_BEARER_TOKEN_BEDROCK`.
- **Open design decisions** D-004 to D-007 in `.kiro/specs/ghost-narrator/design.md` section 13 have no ADR yet.

## Content and rights

- **Public-domain film.** Nosferatu (1922) is public domain as a work. A specific print or score can carry separate rights. No print is chosen, and only the title card text is used verbatim in sample data. Verify rights before publishing any film in `published/`.
- **Claim scope.** The scheduler guarantees only that approved descriptions do not overlap speech, other cues, or title cards read aloud, within its stated tolerance. It supports a WCAG 1.2.5 workflow. It does not make a video conform.
- **Silent film.** For silent film, the guarantee is about collisions with title cards and other cues, not about speech.

## Tooling

- **`npm audit` reports 0 vulnerabilities** as of 2026-11-21, after bumping `aws-cdk-lib` from 2.277.0 to 2.278.0 to replace its bundled minimatch (see `docs/DEPENDENCY-OVERRIDES.md`). Earlier logs are in `evidence/runs/`. New advisories can appear at any time, so re-run it before submission.
- **CI files are on `main`, and no CI run was verified here.** `.github/workflows/ci.yml` is tracked on `main`. The branch `chore/ci-workflow` was not found among the remote heads or local branches on 2026-11-12. This audit did not check a CI run result. Owner confirmation needed on the intended rule (GAP-036).
- **Moto is the local AWS emulator, and a few services are incomplete.** A test-only launcher adds presign expiry, a Bedrock Converse response and a no-Docker Lambda reply so those code paths are exercised over HTTP; see `scripts/moto-test-server.py` and `docs/TESTING.md`. The stubs do not call a model or run function code, and the Bedrock control plane is still unimplemented. The Worker emulator suite forces HTTP/1.1 for Polly and Bedrock Runtime because Moto serves no HTTP/2. No live AWS run is recorded in the local emulator suite; deployed runs are recorded in `evidence/gate/BROWSER-SWEEP.md` and `docs/GATE.md`. The smoke checklist is in `docs/RUNBOOK.md`.
- **External links are not fetched** by `links:check`. Only internal files and anchors are checked.
- **Booth app folder is outside Vitest.** Booth tests run from `apps/booth/lib`, `src`, `components` and `test` (`vitest.config.ts`). Route handlers are tested from `apps/booth/test`. `apps/booth/app` is not in the Vitest include list.
- **Prompt labels are curated, not human.** `worker/src/drafter/eval.ts` measures draft, critic and OCR answers against a golden set, with a live judge option that uses a different model. The nine reference labels in `eval-golden.ts` were curated from the documented rules during the 2026-11-18 audit. They need review by a describer before a passing run is a quality gate. Details are in `docs/TESTING.md`.
- **Markdown is gated by `style:check` and `links:check`, not Prettier.** Prettier covers code only.
- **Loose files (AUD-006).** The audit named `defined.txt`, `gc.sh`, `intrace.txt`, `tdef.txt`, `tused.txt` and `used.txt`. None is at the repository root, and `defined.txt` and `gc.sh` are not at `.git/defined.txt` or `.git/gc.sh`. The other four were not searched for inside `.git`. The owner decides whether to delete any of them.
- **Commit count is high.** `main` has 282 commits (`git rev-list --count main`, counted at `main` 210720f), above the 25 to 45 target. History is not rewritten without the maintainer's say (AUD-005).

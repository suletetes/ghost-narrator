# Bug Report — ghost-narrator (full codebase static audit) — 2026-11-20

## Summary (after fix pass, 2026-11-20)
- Critical: 3 fixed, 0 open
- Intermediate: 18 fixed, 0 open
- Normal: 28 fixed, 0 open
- Total: 49 findings, all fixed. Full `npm test` (1619 passed, 1 expected failure, 60 skipped), `npm run test:props`, typecheck, lint, format and style checks pass under Node 22.

Resolution notes:
- BUG-012 is fixed with a layered cap: the global `CAP#<day>` remains the hard cost ceiling, and optional `PER_SESSION_GENERATION_CAP` / `PER_ADDRESS_GENERATION_CAP` ceilings are enforced in the same atomic DynamoDB transaction. Unset options preserve the documented global-only behavior. The address is derived server-side from the trusted headers fixed in BUG-008; tests cover per-session, per-address and no-leak-on-secondary-refusal.
- BUG-006 is fully fixed: the project-settings voice/rate re-measure loop now claims a deterministic idempotency scope (target voice/rate + cue versions) before `claimGeneration`, so concurrent identical PATCHes share one paid pass while a resumed partial pass gets a fresh scope.
- BUG-016 is fixed with a detached, deeply frozen artifact snapshot on timeout/cancel rather than awaiting the orphaned work promise (an existing test uses a never-resolving promise). The run loop breaks on a non-done stage, so no later stage can mutate the snapshot.
- BUG-033 and BUG-034 were documentation/comment mismatches; the contract was documented rather than structurally changed.
- BUG-038 is fully fixed: `resolveInside` opens the validated file with `O_NOFOLLOW`, compares the descriptor's `dev`/`ino` to the validated `stat`, then copies it into a per-call private scratch directory; ffmpeg reads only that pinned copy. The scratch directory is created and removed by `guardCall`.
- BUG-026 keeps retrying plain `Error` from test runners to preserve the existing runner contract; programmer errors (`TypeError`, `ReferenceError`, `SyntaxError`, `RangeError`) are no longer retried.

Audit method: read-only static analysis for the initial pass (no tests were run during the audit, per request), followed by a fix pass that added regression tests and ran the full suite under Node 22. Full codebase audited: `core/`, LLM prompt/eval code in `worker/src/drafter/`, `worker/`, `apps/booth/`, `mcp/projectionist/`, `apps/usher/`, `infra/` — via direct reads plus parallel subagents. Every Critical finding and the highest-value Intermediate findings were independently re-verified against source before logging.

Skills applied and logged: `bugs-are-annoying` (adversarial taxonomy + severity triage), `code-review-and-quality` (five-axis review), `senior-prompt-engineer` (LLM prompt/eval review).

## 🔴 Critical

### BUG-001: Extended-cue pauses can be placed on top of approved cues, violating the core scheduling guarantee
- **File:** `core/src/pauses.ts:34` (the `placed.every(...)` check inside `isFree`); call site `core/src/pauses.ts:88-90`; flow `core/src/scheduler.ts:296`
- **Issue:** `isFree` checks the *entire* pause window `[t, t+duration)` against speech and read-aloud blocks (line 33), but checks only the *start instant* `t` against placed cues (line 34). A pause whose start is before `p.start - margin` but whose window extends into a placed cue is accepted.
- **Trigger:** `durationMs=20000`, `marginMs=250`, one approved cue placed at `[5000, 6000]` (anchored there), one extended cue with `anchor=2000, duration=3100`, `toleranceMs=2000`. `t=2000` passes `t < p.start - margin` (2000 < 4750) and the window `[2000, 5100)` is free of blocks, so `isFree` returns true and the pause overlaps the placed cue by 100 ms.
- **Impact:** A labeled extended-audio-description pause plays on top of an approved description. This contradicts the project's headline guarantee ("No description is ever scheduled on top of ... another description") and REQ-SCH-002. The export emits a timed cue and a NOTE/sidecar pause that overlap in time.
- **Why tests miss it:** `P1` (`core/test/properties.test.ts:38-55`) builds its overlap set from speech, read-aloud and `s.placed` only — pauses are excluded. `P6` (`core/test/properties.test.ts:190-204`) checks pause windows only against speech/read-aloud, never against placed cues, and even checks only the pause *start* against those blocks. `core/test/pauses.test.ts:98-107` explicitly accepts a pause start at `p.start - margin`, which enshrines the point-check. The intent may be ambiguous: `docs/KNOWN-LIMITATIONS.md:48` scopes the written guarantee to "approved descriptions", while `README.md:25` makes no such exclusion. Owner should confirm intent.
- **Suggested Fix:** Check the whole window against placed cues expanded by margin: `placed.every((p) => windowEnd <= p.start - margin || t >= p.end + margin)` (confirm the half-open boundary convention). Add pauses to the P1 overlap set and assert whole-window clearance in P6, then update the point-check expectation in `pauses.test.ts`.
- **Confidence:** Confirmed by static trace; intent ambiguous as noted.
- **Status:** Fixed - 2026-11-20

## 🟡 Intermediate

### BUG-002: Unvalidated cue anchor can make pause search loop up to the anchor's magnitude
- **File:** `core/src/scheduler.ts:50` (anchor validated as non-negative only); `core/src/pauses.ts:52` (unbounded `d <= tolerance && (anchor - d >= 0 || anchor + d <= lastStart)` loop)
- **Issue:** `validate` never checks `cue.anchor <= durationMs`. For an extended cue whose anchor is far past the clip, `nearestFreePoint` keeps incrementing `d` as long as `anchor - d >= 0`, so a single malformed/overflowed timestamp (e.g. from ffmpeg parsing) makes the scheduler spin for roughly `anchor` iterations instead of `tolerance`.
- **Trigger:** `durationMs=20000`, extended cue `anchor=1_000_000_000`, `toleranceMs=2000`, default margin. The loop condition stays true until `d` reaches 1e9; each iteration does O(1) work but the call never terminates in useful time.
- **Impact:** CPU denial / effective scheduler hang on corrupt or hostile upstream timing data. The existing test at `core/test/pauses.test.ts:89-96` only covers a huge *tolerance* with a small anchor, not a huge anchor.
- **Suggested Fix:** Reject `c.anchor > durationMs` in `scheduler.validate` (and ideally `c.duration > durationMs`), and bound the search to `d <= Math.min(toleranceMs, Math.max(anchor, lastStart - anchor) + 1)` or clamp the anchor into `[0, lastStart]` before searching.
- **Status:** Fixed - 2026-11-20

### BUG-003: A title-card cue in `extended` status bypasses its read-aloud block and is treated as a generic pause
- **File:** `core/src/scheduler.ts:55-57` (title-card block validation only when `status === "approved"`); `core/src/scheduler.ts:259-265` (`extended` cues are skipped before the title-card branch)
- **Issue:** The N-09 rule places a title-card cue at its read-aloud block, but `schedule` skips all `extended` cues before it reaches that branch, so an `extended` title-card cue falls through to `placePauses` and is scheduled as an ordinary pause at its anchor. Validation also does not require a matching read-aloud block for it.
- **Trigger:** A cue with `source: "title-card"`, `status: "extended"` — reachable through the state table (`core/src/lifecycle.ts:46`, `"approved/extend": "extended"`) — e.g. a describer extends a title-card reading.
- **Impact:** The title-card reading is no longer bound to the block it must cover; it may be placed elsewhere within tolerance or left unplaced, and exports as a NOTE/pause instead of a timed block. Inconsistent with the title-card guarantee.
- **Suggested Fix:** Move the title-card branch before the `extended` skip so all active title-card cues are placed at their block, or forbid `extend` on title-card cues in the transition layer and validate block existence for every active title-card cue.
- **Status:** Fixed - 2026-11-20

## 🟢 Normal

### BUG-004: Pause-feasibility property checks only the start instant against blocks
- **File:** `core/test/properties.test.ts:198`
- **Issue:** `P6` computes `inside` with `b.start < x.at && x.at < b.end`, i.e. it tests only the pause start against speech/read-aloud blocks, not `[x.at, x.at + x.duration)`. (The unit tests in `core/test/core-fix-f21-pauses.test.ts` do cover the whole window, so the code is correct here — this is a test-strength gap, not an active defect.)
- **Impact:** A future regression that reintroduces the F21 point-check bug against speech would pass the property suite.
- **Suggested Fix:** Use overlap of `[x.at, x.at + x.duration)` with each block, and include placed cues in the same check (ties to BUG-001).
- **Status:** Fixed - 2026-11-20

## Critical (continued — Booth)

### BUG-005: Idempotency records persist a success response before the work succeeds, so failed writes replay as fake successes
- **File:** `apps/booth/lib/transition.ts:266-275` (claim at `:266`, commit at `:271`); `apps/booth/lib/repository/dynamo.ts:633-649`; also `apps/booth/lib/flags.ts:59-65` and `apps/booth/lib/export.ts:148-153,189-195`
- **Issue:** `claimIdempotency(scope, record)` stores the *full success response* as the claim (DDB `PutItem` with `attribute_not_exists(sk)`). Only afterwards does `commitTransition()`/`appendFlag()`/`putText()` run. If that second step throws — a `VersionConflictError` from a concurrent write (handled at `transition.ts:273`), a transient `TransactionCanceledException`, or an S3 error — the idempotency record stays live for 24 h. A retry with the same key returns `ok(claim.response)` (`transition.ts:267-268`) and reports success when nothing was written.
- **Trigger:** any `commitTransition` failure after line 266, then retry the same `idempotencyKey`. The decision never enters the audit log and the cue status never changes, yet the UI shows "saved" and can go on to export a wrong VTT.
- **Impact:** silent data-integrity failure on a realistic race/transient-error path; corrupts the review/audit record.
- **Verified:** read `transition.ts:266-275` and `dynamo.ts:633-649` directly — the claim record is built by `idempotencyFor(persisted)` at `:192-198`, which embeds `response`, and is passed to `claimIdempotency` before `commitTransition`.
- **Suggested Fix:** claim with a `pending` marker containing no replayable response; write the real response atomically with the business write (include the idempotency `Put` in the same `TransactWriteItems` as the cues/decisions, conditionally on the marker still being `pending`). Delete/expire the marker on failure. Apply the same pattern to `flagCue` and `exportProject` (the latter has no claim at all).
- **Status:** Fixed - 2026-11-20

## 🟡 Intermediate (continued — Booth)

### BUG-006: Concurrent duplicate paid calls double-spend the global daily cap before idempotency is claimed
- **File:** `apps/booth/lib/transition.ts:157` (gate) vs `:266` (claim); `apps/booth/lib/export.ts:169` vs `:189`; `apps/booth/lib/shorten.ts:50-65`; `apps/booth/lib/analysis.ts:273-285`
- **Issue:** In `applyTransition`, `claimGeneration()` (and the paid `measureAndRender`) runs at line 157, but the atomic `claimIdempotency` that deduplicates the request is at line 266. Two concurrent requests with the same key both pass `getIdempotency`, consume a generation slot, call Polly, then only one wins the claim — leaving an orphaned audio object and two cap slots gone. `exportProject` has no claim at all; `shortenCue` has no idempotency key in its contract.
- **Impact:** exhaustion of the shared 20/day generation cap and direct cost (`CAP#<day>` is global per `docs/RUNBOOK.md:30`); orphaned audio objects; max-drafts bypass under race in `shortenCue`.
- **Suggested Fix:** move the idempotency claim (or a per-(session,cue,action) lock) to the very start of each paid path before `claimGeneration` and the worker call; add an idempotency key to the shorten contract.
- **Status:** Fixed - 2026-11-20 (all paid paths, including project settings re-measure, now claim a deterministic idempotency scope before spending; concurrency regression test added)

### BUG-007: Unbounded anonymous session creation on every mutating request
- **File:** `apps/booth/lib/session.ts:108-122`; `apps/booth/lib/api.ts:42-44`
- **Issue:** `openRoute` persists a new `SESSION#<hash>` record (30-day TTL) for any POST with no/old cookie *before* `requireDescriber` rejects it. The write-limit (`refuseOverWriteLimit`) is keyed by that brand-new `session.id`, so a caller who drops the cookie gets a fresh quota every time. Only invite, export and CSP-report routes have address/global counters.
- **Impact:** DDB write amplification/table growth from a trivial flood; rate limits for anonymous writes are ineffective.
- **Suggested Fix:** do not persist a session until an action succeeds, or require an address/global counter before the session write on every mutating route.
- **Status:** Fixed - 2026-11-20

### BUG-008: Per-address invite/CSP/export limits trust a client-controlled header
- **File:** `apps/booth/lib/invite.ts:12-16`; `apps/booth/lib/csp-report.ts:84-92`; `apps/booth/lib/export.ts:23-35`
- **Issue:** `clientAddress()` prefers `x-forwarded-for`, then `x-real-ip`, with no proof the host rewrote them. Where a proxy appends rather than overwrites, an attacker rotates the header to reset `INVITE#addr#…`, `CSPREPORT#addr#…`, `EXPORT#addr#…` buckets. Global counters still bound the total, so this is not a full bypass.
- **Impact:** removes the per-source protection the code comments promise.
- **Suggested Fix:** use a platform-trusted client-IP header (`x-vercel-forwarded-for`/`request.ip`) and only fall back to socket address; document the trust boundary.
- **Status:** Fixed - 2026-11-20

### BUG-009: E2E/mock runtime switch is only guarded at startup
- **File:** `apps/booth/lib/e2e.ts:58-60` vs `:75-84`; `apps/booth/next.config.ts:8`; `apps/booth/lib/repository/index.ts:18-24,35-39`; `apps/booth/lib/storage.ts:139-142`
- **Issue:** `assertE2eStartupAllowed()` runs when `next.config.ts` is evaluated (build time). If `BOOTH_E2E=1` is introduced as a *runtime* function env var, `e2eEnabled()` returns true at request time (verified: line 58-60 only checks the flag), silently switching to `MemoryRepository` with seeded projects and `e2eStorage` that returns fake unsigned URLs. `mockEnabled()` also turns on whenever e2e is on.
- **Impact:** persistence and reads silently replaced in a deployed build; violates the documented "must never reach a deployed build" invariant.
- **Suggested Fix:** re-check `productionSignal(env)` inside `e2eEnabled()`/`mockEnabled()` at call time and throw or ignore the flag.
- **Status:** Fixed - 2026-11-20

### BUG-010: Write-limit slot consumed before body validation on several routes
- **File:** `apps/booth/app/api/projects/route.ts:38-40`; `app/api/projects/[id]/analyze/route.ts:22-27`; `app/api/projects/[id]/route.ts:55-59`; `app/api/projects/[id]/upload-url/route.ts:23-28`; `app/api/projects/[id]/export/route.ts:24-38`
- **Issue:** These call `refuseOverWriteLimit()` before `parseBody()`, while other modules deliberately validate first ("Validate the shape before claiming a write slot (O3)": `schedule.ts:76-80`). A malformed/oversized body burns a quota slot.
- **Impact:** a client can exhaust its own minute quota with invalid input; inconsistent enforcement across routes.
- **Suggested Fix:** parse and validate first, then claim the slot, as `schedule/route.ts:28-32` already does.
- **Status:** Fixed - 2026-11-20

## 🟢 Normal (continued — Booth)

### BUG-011: Visitor VTT-only export exists on the server but is unreachable in the shipped UI
- **File:** `apps/booth/app/api/projects/[id]/export/route.ts:24-34`; `apps/booth/components/export/ExportPanel.tsx:297,314`
- **Issue:** the server permits `includeMix:false` for visitors with address counters, but the UI disables the export button for visitors. Documented contract and UI disagree.
- **Suggested Fix:** pick one contract — enable VTT-only export for visitors in the UI, or require a describer on the server — and document it.
- **Status:** Fixed - 2026-11-20

### BUG-012: Shared daily generation cap lets one session deny service to all users
- **File:** `apps/booth/lib/repository/dynamo.ts:517-520`; `apps/booth/lib/gate.ts:46-64`
- **Issue:** `claimGenerationSlot(day, cap)` uses one `CAP#<day>` counter for all sessions. Confirmed intentional (`docs/RUNBOOK.md:30`), but a single compromised invite holder can exhaust generation for everyone.
- **Suggested Fix:** key the cap by `session.id`/tenant as well as day if multi-tenant use is intended.
- **Status:** Fixed - 2026-11-20 (global cap kept as the hard ceiling; opt-in per-session and per-address ceilings added, claimed atomically in one DynamoDB transaction; scope derived from the server-resolved session)

### BUG-013: `shift` documented in frame-step API but not implemented
- **File:** `apps/booth/components/timeline/model.ts:98-107`; `apps/booth/src/review.ts:143-155`
- **Issue:** `movePlayhead(frame, frames, rate, durationMs)` documents stepping "by one second with `shift`" but has no `shift` parameter; callers must pre-multiply. Doc/contract mismatch only.
- **Status:** Fixed - 2026-11-20

### BUG-014: `MemoryRepository.deleteProject` leaves idempotency records behind
- **File:** `apps/booth/lib/repository/memory.ts:54-63`
- **Issue:** deletes projects/cues/decisions/flags/runs/stages/timelines but not idempotency scopes. DDB self-heals via TTL; memory mode (dev/test/e2e) diverges. Project ids are random so no cross-project replay.
- **Status:** Fixed - 2026-11-20

### BUG-015: Offset pagination over a mutable list
- **File:** `apps/booth/lib/projects.ts:157-163`
- **Issue:** `nextCursor` is a numeric offset into a freshly sorted list; concurrent creation/deletion or `createdAt` ties cause duplicates/skips across pages.
- **Suggested Fix:** use a stable keyset cursor (`createdAt,id`).
- **Status:** Fixed - 2026-11-20

## 🔴 Critical (continued — Worker)

### BUG-016: Stage timeout/cancel does not stop `work(ctx)` — background work mutates state and writes to S3 after the stage is committed
- **File:** `worker/src/handler.ts:403-435` (race at `:416`, final write at `:428-435`)
- **Issue:** `await Promise.race([work(ctx), timeout])` settles on timeout/cancel, but `work(ctx)` is never cancelled or awaited — no `AbortSignal` is passed and no cancellation token is checked inside it. The only thing halting the orphaned work is its next `ctx.checkpoint()`, which throws once `stopped = true` (`:390`). Between timeout and that checkpoint, work can finish an S3/Polly/Bedrock call, push a draft cue, or set `cue.duration`/`measuredHash` on `state.artifacts`. The `finally` writes `putArtifacts` at `:434` before the background mutation, but `runAnalysisEvent` (`worker/src/lambda.ts:326-332`) later publishes the same live `state.artifacts` object — so cues from a stage declared `failed`/`cancelled` can be published and orphaned S3 objects created with no artifact record.
- **Trigger:** a stage where an individual AWS/ffmpeg call outlives the stage budget — e.g. a slow Bedrock call on a late shot of a long clip, or cancellation mid-invocation.
- **Impact:** non-deterministic published cue set; artifacts diverge from S3; cues from failed stages reach the studio. Violates "a failed stage leaves consistent state."
- **Verified:** read `handler.ts:403-435` directly — `Promise.race([work(ctx), timeout])` at `:416`, `finally` writes `putArtifacts(state.artifacts)` at `:434`, no await of the work promise.
- **Suggested Fix:** thread an `AbortSignal`/epoch token into all stage work and awaited calls; after the race, await the work promise to settle in a `catch` before the final `putArtifacts`, and reject artifact mutations whose epoch no longer matches.
- **Status:** Fixed - 2026-11-20 (frozen detached artifact snapshot + swallowed orphan rejection instead of awaiting the work)

## 🟡 Intermediate (continued — Worker)

### BUG-017: Measurement hash resolution disagrees with the rate actually rendered by Polly
- **File:** `worker/src/measure/hash.ts:9` (`speakingRate.toFixed(3)`) vs `worker/src/measure/polly.ts:63` (`Math.round(rate * 100)`)
- **Issue:** the hash encodes the rate at 0.1% resolution while the SSML rate uses 1% resolution. Two rates that `toFixed(3)` maps to the same string can render different SSML. The hash also keys the S3 audio object (`measure/types.ts:34-38`), so a cached hit returns audio rendered at the wrong rate.
- **Trigger:** the same cue text and voice re-measured at `rate=1.0049` (SSML `100%`) then `rate=1.0051` (SSML `101%`) — both hash to `...|1.005|...`.
- **Impact:** stale audio/duration reused after a rate change; one cue's audio key collides with another's. Tight trigger: requires 4th-decimal rate differences on identical text/voice.
- **Suggested Fix:** derive the hash from the exact canonical value sent to Polly (e.g. `Math.round(rate*100)` or the SSML rate string), or quantize `rate` once and use it in both hashing and rendering.
- **Status:** Fixed - 2026-11-20

### BUG-018: Mix accepts overlapping cue windows → double-ducking and simultaneous descriptions
- **File:** `worker/src/ffmpeg/mix.ts:37-45,47-65`; `worker/src/lambda.ts:130-165`
- **Issue:** neither `parseServiceEvent` nor `buildMixArgs` checks that cue windows are mutually disjoint, even though the comment at `mix.ts:47-48` asserts it. Overlapping `volume=...enable='between(...)'` filters duck the original twice and two `adelay`ed cue tracks play at once.
- **Trigger:** a `mix` event with two individually-valid but mutually-overlapping `[startMs, endMs)` windows.
- **Impact:** 24 dB ducking in the overlap and two descriptions spoken on top of each other — a direct breach of the central guarantee via an unvalidated synchronous boundary.
- **Verified:** `mix.ts:38-45` validates each window individually; no pairwise check; comment at `:47-48` assumes disjointness.
- **Suggested Fix:** sort windows and reject overlaps in `buildMixArgs` and `parseServiceEvent`.
- **Status:** Fixed - 2026-11-20

### BUG-019: Draft cache scope embeds random cue ids → cache misses across full runs
- **File:** `worker/src/handler.ts:195-198,705-716`; `worker/src/drafter/prompt.ts:53-55`
- **Issue:** `draftCacheScope` hashes `buildDraftPrompt(input)`, which includes `previousCues` as `<cue id="…">`. Those ids come from `deps.newId()` → `randomUUID()` (`pushDraft`, `handler.ts:665`), so a fresh run changes the prompt hash for every shot after the first.
- **Trigger:** run the pipeline twice on the same clip; shot 2+ scopes change because shot 1's ids changed.
- **Impact:** the image-hash description cache (REQ-DRF-004/011) silently misses across runs, causing redundant Bedrock calls and cost.
- **Suggested Fix:** exclude identifiers from the cache-scope hash (hash only text/structure), or derive cue ids deterministically from `(shotId, text)`.
- **Status:** Fixed - 2026-11-20

### BUG-020: Shorten cap check is not atomic → concurrent requests exceed the two-draft cap
- **File:** `worker/src/shorten.ts:48-60`; `worker/src/repository.ts:307-314`
- **Issue:** `shortenedCount` reads all cues and compares to `MAX_SHORTENED_DRAFTS`, then `putCue` writes unconditionally. No conditional/transactional guard on the count.
- **Trigger:** two concurrent `shorten` events for the same `cueId` both observe `existing = 0` and both create a draft (and bill a critic + Polly call each).
- **Impact:** up to four shortened drafts for one cue, violating A-08/REQ-CRT-007.
- **Suggested Fix:** conditional write keyed on a per-cue counter or a reservation item (`attribute_not_exists`).
- **Status:** Fixed - 2026-11-20

### BUG-021: Card text change/removal can drop a measured cue or leave stale approved text scheduled
- **File:** `worker/src/handler.ts:576-605` (esp. `:580-584`, `:586`, `:602`)
- **Issue:** in `syncCardCues`, when text becomes unreadable but an existing cue is approved+measured (`measuredHash !== undefined`), the removal guard at `:581` is false, so the stale approved cue with old text remains and is scheduled at `:846-858`. Conversely, when text changes and the cue is measured, `:602` replaces it with a new `status:"draft"` cue lacking `duration`/`measuredHash`, discarding the measurement and approval even though the doc comment at `:574` says it only replaces the unmeasured cue.
- **Trigger:** a `cardIds` retry where OCR returns different text or empty text for a card whose read-aloud cue was already approved.
- **Impact:** stale audio scheduled against new text, or an approved cue silently reverts to an unmeasured draft; comment/behavior mismatch.
- **Suggested Fix:** invalidate the measured hash and approval whenever text changes, and always remove the cue when the block becomes unreadable regardless of measured state.
- **Status:** Fixed - 2026-11-20

### BUG-022: Corrupt stored JSON crashes read paths (no parse guard)
- **File:** `worker/src/repository.ts:67-70` (`readBody`), used by `getProject`, `getStages`, `listCues`, `getTimeline`, `readRun`
- **Issue:** `JSON.parse(body)` is unguarded; a malformed/truncated DDB `body` or S3 artifact throws out of the read path.
- **Trigger:** a hand-edited, partially-written or truncated stored item.
- **Impact:** handler throws an unhandled error instead of a coded `Result`; run aborts with an opaque Lambda failure.
- **Suggested Fix:** wrap the parse in try/catch; return null / `E_INTERNAL` naming the key.
- **Status:** Fixed - 2026-11-20

### BUG-023: Overlapping black spans can yield overlapping read-aloud blocks and title-card cues
- **File:** `worker/src/ffmpeg/black.ts:42-51,101-111`; `worker/src/handler.ts:533-543`; `core/src/gaps.ts:27-37`
- **Issue:** `parseBlackSpans` does not merge/dedupe overlapping spans and `titleCardCandidates` does not check disjointness. Two overlapping candidates become overlapping `readAloud` blocks; the scheduler does not validate read-aloud disjointness and places approved title-card cues at each `block.start..block.end`.
- **Trigger:** ffmpeg output with overlapping `black_start` spans (e.g. a trailing open span plus a later detection).
- **Impact:** two title-card descriptions scheduled on top of each other — breaches the central guarantee.
- **Suggested Fix:** run black spans through `mergeIntervals` before candidate selection and validate disjoint read-aloud blocks before scheduling.
- **Status:** Fixed - 2026-11-20

### BUG-024: Stage artifacts are persisted only in the `finally` block
- **File:** `worker/src/handler.ts:389-393` (`checkpoint` writes only `putStage`), `:431-434` (`finally` writes `putArtifacts`)
- **Issue:** artifact changes (shots list, per-shot keyframes/cues) survive only when the stage's `finally` runs. A hard Lambda kill/OOM mid-stage loses all in-stage artifacts.
- **Trigger:** process termination mid-stage during a long run.
- **Impact:** completed sub-work within a stage is lost; weakens "a stopped run keeps the stages it finished."
- **Suggested Fix:** persist artifacts inside `checkpoint()` (throttled) as well as in `finally`.
- **Status:** Fixed - 2026-11-20

## 🟢 Normal (continued — Worker)

### BUG-025: `throwIfAllFailed` tie-break is order-dependent, contradicting its comment
- **File:** `worker/src/handler.ts:171-187` (loop `:179-183`)
- **Issue:** comment says ties keep the first code *seen*, but the dominant updates on strictly-greater running count; the winner is the first code to *reach* the max count. Failures `[A, B, B, A]` end with `B` dominant although `A` was first seen.
- **Impact:** deterministic but not the documented choice; error codes can differ with item ordering.
- **Suggested Fix:** count all failures first, then pick the max-count code with first-seen as an explicit tie-break.
- **Status:** Fixed - 2026-11-20

### BUG-026: `runFfmpeg` swallows every exception and retries
- **File:** `worker/src/ffmpeg/run.ts:53-65` — a programmer error (e.g. `TypeError` from malformed args) is treated as a transient ffmpeg failure, retried, and reported as generic `E_FFMPEG`, hiding the real bug. **Suggested fix:** catch only known transient process errors.
- **Status:** Fixed - 2026-11-20

### BUG-027: Short audio can round to 0 ms and fail measurement
- **File:** `worker/src/lambda.ts:234-247`; `worker/src/ffmpeg/probe.ts:128-140` — `parseMediaDurationMs` rejects `seconds <= 0`, so a sub-millisecond render yields `{duration:0}` → `E_INGEST_UNSUPPORTED` → the measure cue fails with `E_POLLY`. **Status:** Fixed - 2026-11-20

### BUG-028: `audioCodec === null` branch skips source download
- **File:** `worker/src/handler.ts:641-655` — correct for speech, but `state.source` is never fetched, so a later stage needing the source on a resumed run with no probe artifacts would fail. Dormant: probe always precedes speech-map today. **Status:** Fixed - 2026-11-20

### BUG-029: Boundary vs measurer rate validation split
- **File:** `worker/src/lambda.ts:183-185` checks `Number.isFinite` only; range is enforced in `worker/src/measure/types.ts:51-53`. Correct today, fragile if the measurer is swapped. **Status:** Fixed - 2026-11-20

### BUG-030: `parseBlackSpans` regex cannot match negative/scientific times
- **File:** `worker/src/ffmpeg/black.ts:44` — ffmpeg normally emits positive decimals; unusual logs silently drop spans. **Status:** Fixed - 2026-11-20

### BUG-031: `parseLumaSamples` assumes `YAVG` follows a `frame:` line
- **File:** `worker/src/ffmpeg/black.ts:78-94` — a metadata format reorder would silently yield zero candidates. **Status:** Fixed - 2026-11-20

### BUG-032: Cue-id regex interpolated into `RegExp`
- **File:** `worker/src/lambda.ts:155` — safe only because `CUE_ID_PATTERN`/`PROJECT_ID_PATTERN` exclude metacharacters; keep the escaping invariant explicit. **Status:** Fixed - 2026-11-20

### BUG-033: `DynamoDB.putStage` is unconditional
- **File:** `worker/src/repository.ts:189-196` — last-write-wins on concurrent writers to the same stage; acceptable given single-run-per-project enforcement, but an explicit assumption. **Status:** Fixed - 2026-11-20

### BUG-034: `instructionFlagFor` sets `from === to === cue.status`
- **File:** `worker/src/publish.ts:62-74` — harmless but unusual for a flag record that normally represents a transition. **Status:** Fixed - 2026-11-20

### BUG-035: OCR cache scope has no prompt version
- **File:** `worker/src/titles.ts:21-23` — a future OCR prompt change would silently reuse stale text; drafts correctly include `PROMPT_VERSION`. **Status:** Fixed - 2026-11-20

## 🟡 Intermediate (continued — MCP / usher / infra)

### BUG-036: Timed-out MCP tool calls leave orphan ffmpeg processes running
- **File:** `mcp/projectionist/src/errors.ts:29-48`; `mcp/projectionist/src/ffmpeg.ts:25-29`; `worker/src/ffmpeg/run.ts:26-38`
- **Issue:** `guardCall` resolves the `Promise.race` with `E_FFMPEG` at the 60 s deadline and calls `controller.abort()`, but the work promise is not awaited and the `AbortSignal` is not passed to `execFile` (`runProcess` uses `{ timeout, maxBuffer, windowsHide }` with no `signal`). `runStage`'s guarded runner checks `signal.aborted` only *before starting* a new process. A tool runs several sequential stages, each with its own full 60 s timeout.
- **Trigger:** a slow clip where `probeClip` consumes most of the 60 s, so the next ffmpeg stage starts near the deadline; the tool call returns at t=60 s while that subprocess keeps running until its own t+60 s timeout.
- **Impact:** each timed-out call can leave an ffmpeg process burning CPU/memory for up to another 60 s; concurrent calls accumulate them → local DoS/cost.
- **Verified:** `errors.ts:33-47` aborts + resolves race without awaiting work; `ffmpeg.ts:25-28` checks `context.signal?.aborted` only before calling `context.runner`.
- **Suggested Fix:** thread the `AbortSignal` into `execFile`'s `signal` option so the child is killed on abort; share one absolute deadline across all stages of a call.
- **Status:** Fixed - 2026-11-20

### BUG-037: MCP `notifications/cancelled` unhandled → paid Bedrock call cannot be cancelled by the client
- **File:** `mcp/projectionist/src/index.ts:70-76`; `mcp/projectionist/src/ocr.ts:91-115`
- **Issue:** the server registers handlers only for `ListToolsRequestSchema` and `CallToolRequestSchema`; there is no handler for MCP cancellation, so a cancelled `read_title_cards` call keeps working until its internal 60 s deadline. The signal joined in `ocr.ts` is the deadline signal, not a client-cancellation signal.
- **Trigger:** a client cancels a title-card read that has already issued a Bedrock `Converse` request.
- **Impact:** the paid request continues for the rest of the window after the client gives up — unnecessary spend, contrary to the F25 cost-control intent.
- **Suggested Fix:** implement the cancellation-notification handler and feed a per-call `AbortController` from it into the context signal.
- **Status:** Fixed - 2026-11-20

### BUG-038: Symlink TOCTOU between sandbox check and file use
- **File:** `mcp/projectionist/src/sandbox.ts:22-38`; `mcp/projectionist/src/catalog.ts:52-62`
- **Issue:** `resolveInside` does `realpath` → `isInside` → `stat`, then returns a *string path* opened later by ffmpeg/ffprobe/`readFile`. Nothing pins the inode, so a file inside WORKDIR can be swapped for an out-of-sandbox symlink between validation and use. `resolveCatalogId` has the same gap.
- **Trigger:** an attacker with write access to a file under WORKDIR races a tool call, replacing the validated file with a symlink pointing outside after validation but before ffmpeg opens it.
- **Impact:** ffmpeg/ffprobe (or `readFile` in `ocr.ts:104`) reads a file outside the sandbox. Symlinks *present at check time* are handled correctly — this is a race only.
- **Suggested Fix:** open with `O_NOFOLLOW` and validate the already-open fd (or a handle-based API), not a re-opened path string; at minimum re-check `realpath` immediately before use.
- **Status:** Fixed - 2026-11-20 (validated files are opened with O_NOFOLLOW, the descriptor's dev/ino is checked against the validated file, and an inode-pinned copy is handed to ffmpeg from a per-call private scratch directory)

## 🟢 Normal (continued — MCP / usher / infra)

### BUG-039: `data-usher-alt` alternative can be forged into a false "note" via a spread prop
- **File:** `apps/usher/src/parse/jsx.ts:64-66,84-99,114-121`; `apps/usher/src/rules/videoDescriptionTrack.ts:59-82`
- **Issue:** `videoFacts` sets `spread: hasSpread(opening.attributes)`. `evaluateVideo` returns the "explicit" note (line 67) *before* checking `unknown` (which includes `video.spread`, line 77). A `<video {...p} data-usher-alt="bypass" />` yields a non-failing note although the spread may override the literal at runtime.
- **Impact:** false negative — a video that may lack a description track passes without failing. **Verified:** check order at `:67` vs `:76-82`.
- **Suggested Fix:** evaluate `video.spread`/`dynamic` before treating a literal alternative as authoritative, or suppress the explicit verdict when `spread` is true.
- **Status:** Fixed - 2026-11-20

### BUG-040: JSX suppression comment spoofable by plain text inside an expression container
- **File:** `apps/usher/src/rules/videoDescriptionTrack.ts:30-41`; `apps/usher/src/lint.ts:36` — `isSuppressed` matches raw `source.split(/\r?\n/)` lines, so a string literal whose trimmed text equals a JSX suppression comment suppresses the next `<video>`. **Suggested fix:** derive suppression locations from the AST/comment ranges. **Status:** Fixed - 2026-11-20

### BUG-041: HTML suppression comment accepted inside an attribute value / text node
- **File:** `apps/usher/src/rules/videoDescriptionTrack.ts:30-41` — same raw-line-match root cause; a comment-like string in a `<script>`/attribute suppresses the following `<video>`. **Suggested fix:** use parse5 comment-node locations. **Status:** Fixed - 2026-11-20

### BUG-042: `<track>` detection limited to direct JSX children — misses fragments/conditional wrappers
- **File:** `apps/usher/src/parse/jsx.ts:46-57,106-113` — a descriptions track via a fragment, array, `{cond && <track/>}` or component reference is invisible; a static nested-through-expression track is treated as absent → false `error`. **Suggested fix:** recursively visit the JSX child subtree or classify such cases as `unknown`/`info`. **Status:** Fixed - 2026-11-20

### BUG-043: Explicit symlink file argument bypasses the symlink-skip rule
- **File:** `apps/usher/src/cli.ts:155-169,173-189` — `walk()` skips symlinks, but explicit paths are resolved with `existsSync`/`statSync` (which follow symlinks) and added via `found.add(abs)`. **Suggested fix:** use `lstatSync` and reject symlinks for explicit files too. **Status:** Fixed - 2026-11-20

### BUG-044: `printable()` does not neutralize bidi / zero-width Unicode
- **File:** `apps/usher/src/report.ts:24-31` — only C0/DEL/C1 are escaped; U+202A–U+202E, U+2066–U+2069 and zero-width joiners pass through, allowing visual spoofing of report lines. **Suggested fix:** escape bidi and format characters. **Status:** Fixed - 2026-11-20

### BUG-045: Duplicate frame times cause duplicate work and duplicate records
- **File:** `mcp/projectionist/src/tools/extractFrames.ts:79,89-105` — `timesMs` is deduped via `new Set` at `:79`, but the write loop iterates the undeduped `plan.value` at `:89`, writing the same JPEG twice with `-y` and emitting two identical `frames` path entries. **Verified.** **Suggested fix:** dedup `plan.value` by `timeMs` before the loop. **Status:** Fixed - 2026-11-20

### BUG-046: Regex `$` allows a trailing newline in catalog-id validation
- **File:** `mcp/projectionist/src/schemas.ts:4,12,16,62-67` — `"abc\n"` passes `^[a-z0-9-]{1,64}$` in JS because `$` matches before a final line terminator. No path traversal (catalog ids are never used in path construction), so lookup just returns `E_NOT_FOUND`. **Suggested fix:** add an explicit no-newline check or use a `\z`-equivalent. **Status:** Fixed - 2026-11-20

### BUG-047: Doc mismatch — MCP timeout documented as 120 s, actual 60 s
- **File:** `mcp/projectionist/README.md:50` vs `README.md:32` and `src/context.ts:5` (`TOOL_TIMEOUT_MS = 60_000`). **Status:** Fixed - 2026-11-20

### BUG-048: Budget alerts fire only at 100 % of the limit — no early warning
- **File:** `infra/src/stacks/budget-stack.ts:17-36` (`threshold: 100`, `comparisonOperator: "GREATER_THAN"`) — alerts trigger only after $25/$50 is already spent. Matches the documented design, so this is a cost-control observation rather than a defect. **Suggested fix:** add 50 %/80 % or forecasted notifications. **Status:** Fixed - 2026-11-20

### BUG-049: Generic `E_FFMPEG` hides thrown validator errors (currently unreachable)
- **File:** `mcp/projectionist/src/errors.ts:43`; `mcp/projectionist/src/ffmpeg.ts:16-30`; arg builders in `worker/src/ffmpeg/*` — `guardCall` maps all thrown errors to a fixed `E_FFMPEG`. Several arg builders throw `RangeError`; current Zod constraints satisfy their preconditions, so the path is unreachable today — a robustness/contract issue only. **Suggested fix:** validate all arg-builder preconditions at the Zod layer or map `RangeError` → `E_VALIDATION`. **Status:** Fixed - 2026-11-20

## ✅ Resolved
(none)

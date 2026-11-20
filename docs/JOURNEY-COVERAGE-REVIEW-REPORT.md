# Journey coverage code review report, 2026-11-19

Branch: `audit/journey-coverage-code-review`, resynced from `main` at `80ff404`.
Method: static reading only. **No tests, no build, no synth, no live calls were run.** Specs and
READMEs were treated as claims, not proof. Every row below cites `file:line`. "Served" means a code
path was read, not that a browser or AWS run proved it.

The four reading lanes covered disjoint scopes: Booth API and lib (17 route files, 34 modules),
Booth UI and journeys (93 UI files, 4 e2e files), core and worker (19 + 34 modules), and MCP, usher,
infra, specs and root config (25 + 21 + 9 files plus specs and ADRs).

## 1. Files read

| Area | Files | Unread |
|---|---|---|
| Booth API | 17 | none |
| Booth lib | 34 | none |
| Booth UI (app, components, src) | 93 | binary icon contents not inspected |
| Booth e2e | 4 | none |
| Core | 19 | none |
| Worker | 34 | none |
| MCP projectionist | 25 | `dist/` excluded as generated |
| Usher CLI | 21 | `dist/`, `test/` excluded from deep read |
| Infra | 9 | `cdk.out/` excluded as generated |
| Specs, ADRs, docs, root config | read as claims | `evidence/**` binaries not opened |

Total source files read across the four scopes: approximately 270. `apps/booth/public/` does not
exist. No file in an assigned scope was unreadable.

## 2. Route matrix

All error responses use the envelope from `apps/booth/lib/http.ts:29-51`. There is deliberately no
403; non-owners receive 404 (`core/src/authz.ts:79-97`).

| Method + path | Auth and authorization | Schema and limit | Main statuses | Rate limit / idempotency | State written | Citation |
|---|---|---|---|---|---|---|
| `GET /api/session` | any; `openRoute` | none, GET | 200; 401 expired describer | none | none | `session/route.ts:8-17`, `session.ts:101-106` |
| `POST /api/session/invite` | any; constant-time compare | invite code, 1 KB | 200; 401; 429 | 10/min+300/h per address and global; no idempotency | 2 session items, counters | `session/invite/route.ts:24-79`, `invite.ts:5-6` |
| `POST /api/csp-report` | public; content-type allowlist | raw <=8192 B | always 204 | 20/min+300/min | counters, log | `csp-report/route.ts:24-38` |
| `GET /api/projects` | any; owner/published filter | `limit 1..100`, cursor | 200; 400 | none | none | `projects/route.ts:10-29` |
| `POST /api/projects` | describer + write gate | title 1..120, cast <=20, 4 KB | 201; 401; 429; 400 | 30/min; no idempotency | project item | `projects/route.ts:32-54` |
| `GET /api/projects/[id]` | read auth | id pattern | 200; 404 | none | presign only | `[id]/route.ts:29-45`, `projects.ts:203-237` |
| `DELETE /api/projects/[id]` | describer, owner, no active run | empty body | 204; 401; 404; 409 | 30/min | storage prefixes, DDB | `[id]/route.ts:48-63` |
| `PATCH /api/projects/[id]` | describer, owner | voice/rate/cast, >=1, 4 KB | 200; 409; 429; 502 | 30/min | cues + project | `[id]/route.ts:66-99` |
| `POST .../upload-url` | describer, owner | contentType enum, 1..500 MB, 1 KB | 200; 400; 404 | 30/min | none | `upload-url/route.ts:13-33` |
| `POST .../analyze` | describer, owner, single active run | retry, ids <=500, 8 KB | 202; 409; 502; 400 | 30/min + daily cap; `claimRun` atomic | RUN active, counter, Lambda invoke | `analyze/route.ts:12-48`, `analysis.ts:205-250` |
| `POST .../analyze/cancel` | describer, owner | empty | 202; 409 | 30/min | RUN cancelRequested | `analyze/cancel/route.ts:10-35` |
| `GET .../analysis` | read auth | none | 200; 404 | none | none, pure settlement | `analysis/route.ts:10-26` |
| `GET .../audit` | read auth, redaction | `format=json|view` | 200; 400; 404 | none | none | `audit/route.ts:10-28` |
| `POST .../schedule` | describer, owner | `{}` strict, 1 KB | 200; 400; 404 | **no rate limit** | none | `schedule/route.ts:11-31` |
| `PATCH .../speech` | describer, owner | version, <=500 spans, 16 KB | 200; 409; 429 | 30/min | timeline + corrections | `speech/route.ts:16-43` |
| `POST .../flag` | any; `authorizeFlag` | idempotency key, 1 KB | 201; 404; 429 | 30/min, non-atomic idempotency | flag + idempotency | `flag/route.ts:12-34` |
| `POST .../transition` | describer, owner | action/version/key/text?/note?, 4 KB | 200; 409; 502 | 30/min, idempotency, daily cap on edit | atomic cues+decisions+flags | `transition/route.ts:18-52` |
| `POST .../shorten` | describer, owner | empty | 201; 409; 429; 502 | 30/min + daily cap | new draft via worker | `shorten/route.ts:21-54` |
| `GET .../cue/audio` | read auth | id + cueId pattern | 200; 404; 503 | none | none, 300 s link | `audio/route.ts:11-27` |
| `POST .../export` | read auth; mix needs describer | `includeMix`, 1 KB | 200; 400; 409; 503; 502; 429 | 30/min, no idempotency | VTT+sidecar written before later checks | `export/route.ts:16-49`, `export.ts:128-183` |

## 3. User journeys

| Journey | Entry / actor | Route and screen order | Failure handling | Verdict | Citation |
|---|---|---|---|---|---|
| Create + upload | describer, `/app` | `/app` -> projects -> upload-url -> PUT -> list | form error, toast, live announce | Served in UI; invite gating only server-side | `ProjectLibrary.tsx:121-186,254-263` |
| Invite / promotion | visitor, header dialog | any page -> `session/invite` -> badge | code error alert; **session read failure hides dialog** | Gap B-R1 | `AccessControl.tsx:38-49,86` |
| Approve / reject / edit / extend / restore | describer, studio | `transition` -> reload -> announce | coded 409/502, stale auto-reload; network catch silent to screen reader | Served, with B-R2 | `ReviewPanel.tsx:67-245` |
| Flag | visitor on unowned or owner | `flag` -> audit entry | helper never throws, announces result | Served | `ListenMode.tsx:70-79`, `StudioView.tsx:120-124` |
| Shorten | approved and unplaced | `shorten` -> new draft | coded errors; silent network catch | Served | `ReviewPanel.tsx:101-122` |
| Speech map edit | analyzed project | `PATCH speech` -> version + schedule | stale auto-reload does not reset local draft | Gap B-R4 | `SpeechMap.tsx:58-59`, `StudioView.tsx:390-400` |
| Schedule | any project | server schedule -> timeline + cue reasons | `scheduleError` banner, no action link | Served | `StudioView.tsx:164-253` |
| Listen | video + approved cues | audio links -> `ListenMode` -> `Player` | missing-audio list; 5xx conflated with missing | Served partially | `StudioView.tsx:92-118`, `ListenMode.tsx:16-82` |
| Export | any state | blocked check -> POST -> 3 links; listen section | blocked list, coded errors, silent network catch | Served | `ExportPanel.tsx:39-308`, `export-logic.ts:32-98` |
| Audit view | project with decisions | `GET audit` -> table, JSON download | alert on error, no Retry | Served weakly | `AuditList.tsx:21-107` |
| Cancel / retry analysis | no cues or details pane | `analyze`, `cancel`, poll every 2 s | coded errors, silent network catch | Served | `AnalysisProgress.tsx:30-149` |
| Demo mode | `/demo`, no sign-in | SampleTiming -> Studio -> reset | 400 ms throttle silently refuses decisions | Served partially | `app/demo/page.tsx:12-77`, `PrototypeStudio.tsx:57-1105` |
| Usher, States, About, landing | public | static pages, accordion, scheduler toy | not applicable | Served | `app/usher/page.tsx:36-118`, `app/states/page.tsx:20-143`, `app/about/page.tsx:11-469` |
| Keyboard only | any page | 3 e2e keyboard paths, command menu, dialog trap | WebKit link focus bypassed by `.click()` | Partial | `e2e/journeys.spec.ts:97-134`, `Dialog.tsx:30-65` |
| Screen reader | any page | live regions, stage announcements, captions | axe only serious+critical; no NVDA/VoiceOver run | Human-only | `announce.ts:8-29`, `layout.tsx:50-56`, `e2e/axe.ts:26-28` |

The 8 worker stages are `probe`, `shots`, `title-cards`, `speech-map`, `drafts`, `critic`, `measure`,
`schedule` (`worker/src/stages.ts:4-13`). Each writes a `running` record, races work against a
budget, and writes the final record and artifacts in `finally` (`handler.ts:348-403`). Cancel is
checked at stage entry and each checkpoint (`handler.ts:341-359`). Stage detail is in the worker
lane report; the important gap is that a stage can end `done` when every item failed (C-R3).

## 4. Permutation summary

| Dimension | Served | Blocked or missing |
|---|---|---|
| Actor | visitor reads/flag/export; describer/owner all writes; expired describer 401; no-cookie GET read-only | visitor sees enabled privileged buttons with no explanation (B-R6); invite dialog vanishes on session read failure (B-R1) |
| Project state | created, analyzing (cancel/poll, analyze 409), in-review, exported (retry subset), failed (retry), deleted (404) | deleted has no 410/tombstone distinction; old exported project loses audio after 30 days (D-F1) |
| Cue status | draft, approved, rejected, extended, missing audio per `transition.ts:143-148` | extended cue with no pause silently skipped (`studio-model.ts:127-128`); shorten can exceed its cap under concurrency (O2 in API lane) |
| Schedule | placed, unplaced with reason, paused, null, error | `scheduleError` shown in read but silently dropped in PATCH/transition (`projects.ts:230-233` vs `:273`); `isFree` checks a point, not the pause interval (`pauses.ts:22-32`) |
| Device | desktop, <=1024px pane-to-tab, 44 px touch targets, reduced motion | studio tabs fail the ARIA tabs pattern and can strand focus (B-R3); only `/about` has a 320 px assertion (B-R8); demo timeline blocks are 20 px click-only divs |
| Data | empty, one, paginated, caps at 500 ids/spans, 200 cues, 20 cast, 50 remeasure | malformed requests consume write quota before validation (O3 in API lane) |
| Failure | 400, 401, 404, 409, 429, 500, 502, 503, timeout, stale, offline banner | no `announceAlert` on network catches (B-R2); 429 cap errors lack `Retry-After` (O4); screen-reader users get no feedback for several failures |

## 5. AI boundary

Every model call uses `ConverseClient` (`worker/src/drafter/bedrock.ts:33-35`). Rules are in the
`system` field; cast, previous cues, read-aloud blocks, cue text and neighbors go through
`escapeData` in the user message (`prompt.ts:4-10,51-93`); output is parsed by strict Zod schemas
with no repair (`schemas.ts:9-27`, `critic.ts:34-44`, `bedrock.ts:68-84`); failures are coded
`E_VISION_INVALID` or `E_VISION_UNAVAILABLE` (`bedrock.ts:145-180`); timeouts are 60 s for drafting
and 30 s for the judge (`bedrock.ts:20-21`, `eval.ts:160`). Instruction-like text is flagged, never
acted on (`publish.ts:190-191`, `shorten.ts:90-91`).

Residual risks: escaping prevents markup closure but not semantic persuasion; flagging occurs at
publish, after the model already answered; a deadline can leave a paid Bedrock OCR call running
because no abort signal reaches the reader (D-F5). MITRE ATLAS mapping: AML.T0051 indirect prompt
injection, AML.T0056 system-prompt extraction, AML.T0024 exfiltration by cost/resource exhaustion.

## 6. API contract findings

The error envelope is consistent (`http.ts:29-51`) and schemas are strict at route boundaries.
Gaps: `/schedule` has no write counter (A-R3); export writes before deciding success and has no
idempotency (A-R4); flag and transition idempotency are read-then-write, not atomic (O1); validation
runs after quota claims on many routes (O3); 429 from cap errors omits `Retry-After` (O4); coded
Result failures are not logged with their correlation id (O5); `E_INGEST_*` and 422 are unreachable
in this deployment (N1). Third-party data is validated at edges: ffprobe JSON through Zod, ffmpeg
stderr through regex, cache JSON through Zod, DynamoDB bodies through raw `JSON.parse`
(`worker/src/repository.ts:69,148,171,272`).

## 7. Mobile and accessibility

Automatic: global focus ring, skip link, dialog focus trap (`Dialog.tsx:30-65`), correct tabs
primitive (`Tabs.tsx:50-83`), polite/assertive live regions (`layout.tsx:50-56`), reduced-motion
overrides (`tokens.css:223-241`), 44 px touch targets <=1024 px (`globals.css:954-993`), axe on
public and studio routes. Human-only or missing: screen reader pass, full Tab order, 320 px reflow
on every route except `/about`, touch ergonomics, and the invalid studio tabs pattern (B-R3). No
mobile emulation project exists in `playwright.config.ts:22-26`. `#main-content:focus` removes the
visible outline (`globals.css:196-198`).

## 8. Findings by severity

No Critical finding was recorded in any lane. This is a scope statement, not a clean verdict.

### Required (deduplicated across lanes)

| ID | Finding | Citation | Impact | Smallest remedy |
|---|---|---|---|---|
| F01 | Audio and exports expire after 30 days, contradicting A-17 and playback contracts | `storage-stack.ts:15-22`, `SECURITY-MODEL.md:56-60`, `requirements.md:627` | a reviewed project loses source and narration after a month | remove `audio/` from expiring prefixes and narrow `projects/` to scratch, or amend A-17, REQ-STU-010, REQ-EXP-006 and close D-010 together |
| F02 | A failed session read hides the invite entry point permanently | `AccessControl.tsx:38-49,86` | visitor cannot promote; create/review unreachable until reload | render an error state with invite button, alert and Retry instead of `null` |
| F03 | Network failure catches never call `announceAlert` | `ReviewPanel.tsx:94-96,117-119`, `SettingsForm.tsx:69-71`, `SpeechMap.tsx:149-151`, `ExportPanel.tsx:123-125`, `AnalysisProgress.tsx:105-107` | screen-reader users get no failure feedback | call `announceAlert` in each catch |
| F04 | Studio/demo tabs lack ARIA tab pattern and can strand focus on small screens | `StudioView.tsx:255-267`, `PrototypeStudio.tsx:301-313`, `globals.css:845-858` | keyboard and screen-reader navigation breaks at <=1024 px | add `aria-controls`, `role=tabpanel`, roving `tabIndex`, arrow keys, move focus after pane switch |
| F05 | Speech map does not resync after a stale conflict | `SpeechMap.tsx:58-59`, `StudioView.tsx:390-400` | user must hard-reload after another edit | key the component on timeline version or sync local draft in an effect |
| F06 | Listen state survives cue transitions and 300 s links expire | `StudioView.tsx:52-55,92-118,291-323` | player keeps stale cues/audio after approve or reject | reset listen state in `reload()` when cue version changes |
| F07 | Privileged controls are enabled for visitors with no UI gate | `ProjectLibrary.tsx:259-263`, `StudioView.tsx:180-190,409-418`, `ExportPanel.tsx:248-256` | user learns only after a failed request | disable or hide with an "Invite required" link to `/app` |
| F08 | Copy-correlation-id button is dead without clipboard API | `app/error.tsx:16-27` | no feedback on insecure context | add `else` branch announcing manual copy |
| F09 | No mobile emulation or 320 px reflow coverage outside `/about` | `playwright.config.ts:22-26`, `e2e/public.spec.ts:46-53` | touch layout unverified | add Pixel/iPhone project and reflow assertions per route |
| F10 | VPATCH voice/rate can render 50 cues sequentially inside a 300 s route | `project-settings.ts:81-99`, `worker.ts:68`, `[id]/route.ts:19` | platform kills the function after paid Polly calls, nothing saved | bound by wall clock or move to async worker, persist partial progress |
| F11 | Session token rotation is two non-atomic writes | `session.ts:158-163` | a failure leaves the old describer token live | one `TransactWriteItems` creating new and expiring old |
| F12 | `POST /schedule` has no rate limit | `schedule/route.ts:19-27` | unbounded 200-cue computation; "saved" comment false | call `refuseOverWriteLimit` and fix comment |
| F13 | Export writes objects before success checks and has no idempotency | `export.ts:128-183` | orphaned S3 content on failure, duplicates on retry | validate and gate before `putText`; add keyed idempotency |
| F14 | Visitor quota bypassable by dropping cookie on export | `api.ts:42-44`, `session.ts:115-122`, `export.ts:128-133` | unbounded S3 writes by anonymous users | add address and global counters to export |
| F15 | Liveness settlement and cancel overwrite concurrent worker writes | `analysis.ts:180-187,273-274`, `dynamo.ts:329-333` | run can be re-marked active or stages lost | conditional writes on `updatedAt`/`active` with retry |
| F16 | `deleteProject` child cleanup is not transactional or re-queried | `dynamo.ts:157-171` | a stage written after the query survives delete | transact queried keys and conditionally delete the project |
| F17 | P4 / REQ-SCH-011 is an accepted unmet requirement | `scheduler.ts:100-115`, `properties.test.ts:110`, `ADR 0014:22-24` | enlarging a gap can unplace an approved cue, which then blocks export | implement the P4 tie-break or keep labelling the requirement unmet in user docs |
| F18 | Description cache key ignores cast, previous cues and read-aloud text | `cache.ts:31-35`, `prompt.ts:51-76`, `handler.ts:163-166,671-680` | stale names/context survive edits | include a hash of prompt inputs in the scope or key |
| F19 | A stage ends `done` when every item failed | `handler.ts:654-705,726-782`, `384-386` | project advances to `drafted` with zero measured cues | throw `StageError` when targets existed and none succeeded |
| F20 | Card ids are positional, so approvals can move to another card | `handler.ts:493-505`, `publish.ts:200-206` | approved text placed on the wrong time span after detection changes | derive ids from span/content or pin from published timeline |
| F21 | Pause feasibility checks a point, not the whole interval | `pauses.ts:22-32,89`, `lifecycle.ts:28-32` | extended description can cut into speech | require `[at, at+duration)` free or document truncation |
| F22 | Catalog targets are not confined to WORKDIR when `published/` is a symlink | `catalog.ts:47-53`, `index.ts:43`, `sandbox.ts:16-39` | a `catalogId` tool call can read outside the configured directory | verify `isInside(workdir, publishedRoot)` after realpath; add symlink test |
| F23 | Normative requirement references point at deleted `ghost-narrator-ui/ui.md` | `requirements.md:486,522`, `SPEC_AUDIT.md:31` and 40+ lines | two accessibility/design requirements have no readable source | restore from history or repoint to ADR 0009 and root tokens.css |
| F24 | ADR 0013 is Accepted while design and A-25 still say Proposed/open | `ADR 0013:3`, `docs/adr/README.md:21`, `design.md:63,607`, `requirements.md:643` | contradictory authority for styling decision | update A-25 and design lines to "Accepted (ADR 0013)" |
| F25 | A timed-out `read_title_cards` can leave a paid Bedrock call running | `readTitleCards.ts:139`, `errors.ts:21-27` | user gets `E_FFMPEG` while a billable call completes | thread `AbortSignal` into the reader and Converse request |
| F26 | Extracted frames are not git-ignored | `extractFrames.ts:18-19,79-83`, `.gitignore:1-52` | source-video JPEGs can be committed | add `.projectionist/` to `.gitignore` |
| F27 | Traceability and tasks cite non-existent paths and gates | `traceability.md:4,78,91,121,143`, `tasks.md:59,184` | operators follow dead files; status claims unreliable | correct the paths and add backticked-path checking |

### Reconciliation across lanes

- REQ-EXP-007: the core/worker lane found no playback implementation, but the UI lane read the
  player at `ExportPanel.tsx:176-209`, added in commit `1dcb773`. The UI claim is therefore served
  statically; F01 still undermines it after 30 days.
- F24 was introduced by the 2026-11-18 decision commit, which changed the ADR status without
  updating `design.md` and A-25.
- No lane found a Critical defect in the files it read. That is not evidence about live behaviour,
  which was explicitly out of scope.

## 9. Unverifiable without tests, live AWS or people

1. Every "served" verdict is static reading; no browser, Vitest, Playwright, cdk synth or build was executed.
2. Real AWS behaviour: DynamoDB conditional conflicts, TTL, S3 presign expiry, OIDC role assumption, IAM policy effects, Bedrock/Polly responses, Lambda timeout at 900 s.
3. Real ffmpeg/ffprobe binaries and log formats on this host; no process was run.
4. Screen-reader output, full Tab order, touch ergonomics, 320 px reflow outside `/about`.
5. The nine gate rows in `docs/GATE.md:17-23`; G1, G2, G3, G6 and G7 have no evidence directories, and G4/G5 Pass cells are blank.
6. `published/CATALOG.json` does not exist, so every `catalogId` MCP journey returns `E_NOT_FOUND` (`catalog.ts:29-35`).
7. Binary icon metadata and `.next/` build artefacts were not executed or inspected.
8. Whether the deleted-file references in F23/F27 are intentional; history was not rewritten.
9. Whether the accepted deviations (F17, D-010) are acceptable to the owner for the submission.

## 10. Verdict

The strongest honest statement supported by this read: **27 Required findings are open across
routes, UI, worker/core and infra/specs, with no Critical finding recorded in the files read.**
The repository is internally consistent enough to pass its own gates, but `spec:check` checks
consistency, not compliance (`scripts/check-specs.mjs:525-648`), and tests were deliberately not
used as evidence. This report does not claim 100% correctness, completeness, or production
readiness. The highest-impact next decisions are F01 (audio expiry), F02/F07 (visitor and session
experience), F10/F11/F15/F16 (paid-call and write safety), and F17/F23/F27 (honest documentation).

## Follow-up 2026-11-19

The owner asked for all findings to be addressed. Four fix streams landed as commits `0e4024f`
(Booth UI), `3abc696` (Booth API and lib), `c8f55dc` (core and worker) and `7ce9e7f` (infra, MCP,
specs). Every gate passed after the fixes: typecheck, lint, format, style, links, spec, kiro and the
full suite (141 files passed, 1556 tests passed, 1 expected fail, 60 skipped).

| Finding | Status |
|---|---|
| F01 to F06, F08 to F15, F17 to F19, F21 to F22, F24 to F27 | Fixed in code or documentation. |
| F07 | Fixed in `ProjectLibrary.tsx` after the UI stream reported it outside its ownership; the create button and delete button are now gated on session class. |
| F16 | Fixed. Child deletes and the conditional project delete now go in `TransactWriteItems` batches of at most 25, with paginated re-query sweeps for late worker writes. The shared fake supports Delete inside a transaction. |
| F09 | Fixed. A global Pixel 5 project runs the whole suite; a typed `seedBrowser` fixture resolves ids by project name so mobile no longer collides with desktop Chromium. A unit test covers the seed ids; browser execution is still unverified without a built server. |
| F20 | Fixed by span-derived card ids; tests that used `card-1` were updated. |
| F23 | Fixed. All normative and narrative citations were repointed to ADR 0009 plus root `tokens.css`; historical audit records keep their citations with a clear replacement pointer. `ghost-narrator-ui/STITCH_PROMPT.md` has no replacement; the current UI sources are the `docs/audit-2026/04*` family plus ADR 0009 and `tokens.css`. |
| F17 (P4 / REQ-SCH-011) | Deliberately not changed. The owner accepted this deviation in ADR 0014, so the report keeps it as an accepted unmet requirement rather than silently altering the scheduler. |
| O1 atomic idempotency | Fixed. `claimIdempotency` uses a conditional `attribute_not_exists(sk)` put inside the write path, so two concurrent identical transitions or flags leave one decision and both callers get the stored response. The claim is a separate conditional put immediately before the transition commit, not inside its transaction; a non-version failure after the claim can still leave a stored claim. |
| F06 link expiry timer | Fixed. Studio and export arm a timer for `DOWNLOAD_SECONDS`, reset listen state on expiry and announce that links must be reloaded. `DOWNLOAD_SECONDS` moved to `lib/limits.ts` so client components do not import server-only modules from `lib/export.ts`. |

Tests that encoded the pre-fix behaviour were updated to the corrected behaviour: pauses, try
scheduler, infra retention, worker handler and the three ProjectLibrary suites. No test was skipped
to hide a failure. This follow-up does not claim 100% correctness; it records what changed and what
remains partial.

# Design: Booth studio

**Version:** 0.1
**Status:** Pre-alpha. Design only.
**Parent design:** `.kiro/specs/ghost-narrator/design.md`. UI design system: `docs/adr/0009-visual-identity.md` and the `--gn-*` tokens in `tokens.css` at the repository root (task T-019).

## 1. Stack

Next.js 16 App Router, React 19, TypeScript strict, plain CSS that reads the `--gn-*` token variables. Tailwind, shadcn/ui and `@base-ui/react` are not used in this build (ADR 0013, Assumption A-25). Dialogs and menus are hand-written and tested (REQ-A11Y-014). Hosted on Vercel. Backend calls go to AWS from route handlers using short-lived credentials from an IAM role assumed through OIDC, never stored keys (REQ-SEC-001, REQ-SEC-011).

## 2. Structure (planned)

Routes follow decision D-016: `/app` and `/app/[projectId]`. The prototype routes `/projects`, `/studio`, `/settings` and `/studio/listen` are replaced by BS-T16. The prototype keeps settings and decisions in browser local storage, and BS-T17 moves them to the server.

```text
apps/booth/
  app/
    layout.tsx            skip link, landmarks, live region host
    page.tsx              landing
    about/page.tsx
    demo/page.tsx
    app/page.tsx          project list
    app/[projectId]/page.tsx
    app/[projectId]/export/page.tsx
    app/[projectId]/audit/page.tsx
    api/
      projects/route.ts
      projects/[id]/upload-url/route.ts
      projects/[id]/analyze/route.ts          starts or retries the Worker run, returns at once
      projects/[id]/analyze/cancel/route.ts   sets Project.cancelRequested
      projects/[id]/analysis/route.ts         returns StageRecords for polling
      projects/[id]/cues/[cueId]/transition/route.ts
      projects/[id]/schedule/route.ts
      projects/[id]/export/route.ts
      projects/[id]/route.ts                         GET project, PATCH settings, DELETE
      projects/[id]/speech/route.ts                  speech spans (BS-T09)
      projects/[id]/audit/route.ts                   redacted audit read
      projects/[id]/cues/[cueId]/audio/route.ts      audio URL for the current measuredHash
      projects/[id]/cues/[cueId]/flag/route.ts      flag decision (Assumption A-02)
  components/
    timeline/             Timeline, TimelineList (text equivalent), Playhead
    cues/                 CueList, CueRow, ReviewPanel
    progress/             StageList
    ui/                   hand-written primitives (Button, Dialog)
  lib/
    repository/           DynamoRepository, MemoryRepository
    drafter/              BedrockDrafter, FakeDrafter
    measure/              PollyMeasurer, FakeMeasurer
    http.ts               validation, errors, correlation id
    gate.ts               invite code and daily cap
```

## 3. State and data flow

- Server is the source of truth for projects, cues, decisions and audit. The client holds view state only.
- The client imports `core` to run `schedule` locally for instant feedback, and the server runs the same function before saving or exporting. The server result wins.
- Lifecycle changes go through one route, `transition`, which calls `core.transition` and then appends a decision. The UI never sets `status` directly.
- Mutations carry a client-supplied `idempotencyKey`, unique per describer session, cue and action, and stored with the decision. A repeated key returns the first result and changes nothing. Keys expire after 24 hours (Assumption A-22). Cue writes carry the cue `version` they read, and a stale version returns `E_VERSION_CONFLICT` (REQ-STU-027).

## 4. Timeline component

- Renders on a single time axis. Lanes: speech, read-aloud, cues, pauses.
- Each block has a text label and a pattern or icon in addition to color, so status is not color only.
- A visually hidden but real `TimelineList` (an ordered list) gives the same information and is also shown on request. It is the text equivalent for REQ-A11Y-005.
- Keyboard: arrow keys move between blocks in time order, Enter opens the review panel for a cue, `[` and `]` jump to the previous or next shot, and Left and Right move the playhead one frame (`ui.md` section 16, UD-023). Focus never moves on its own after updates.

## 5. Review panel

Shows cue text (editable), measured duration, placement window, confidence, source frame thumbnail with alt text, critic findings, and the actions allowed by the lifecycle table for the current status. Disallowed actions are not rendered. A short reason is shown when the action list is empty.

## 6. API conventions

| Concern | Rule |
|---|---|
| Validation | Zod schemas with explicit bounds on every body (REQ-SEC-005, REQ-SEC-015) |
| Errors | `{ error: { code, message, correlationId } }`. Code from the umbrella taxonomy |
| Status mapping | `E_VALIDATION` 400, `E_AUTH_INVITE` 401, `E_SESSION_EXPIRED` 401, `E_NOT_FOUND` 404, `E_STATE_ILLEGAL_TRANSITION` 409, `E_EXPORT_BLOCKED` 409, `E_MEASURE_STALE` 409, `E_PAUSE_DOES_NOT_FIT` 409, `E_VERSION_CONFLICT` 409, `E_CAP_EXCEEDED` 429 (daily cap only), `E_RATE_LIMITED` 429, `E_AUDIO_UNAVAILABLE` 503, `E_FFMPEG`, `E_VISION_*`, `E_POLLY` and `E_RUN_TIMEOUT` 502, `E_INGEST_*` 422, `E_INTERNAL` 500 |
| Generation gate | `lib/gate.ts` runs before any Bedrock, Polly or Lambda call (REQ-SEC-007). `DAILY_GENERATION_CAP` defaults to 20 per UTC day, and the count resets at 00:00 UTC (Assumption A-15). `INVITE_CODE` is compared in constant time (REQ-SEC-026) |
| Upload | Presigned PUT, one key, content type and size limits, short expiry (REQ-SEC-006) |
| Headers | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors` in `next.config` (REQ-SEC-008) |

### 6.1 Endpoints

Every route returns the error object of section 6 on failure. Request bodies are validated with the bounds of section 6.2 before any work runs.

| Method and path | Request | Success response | Status codes | REQ ids | Task |
|---|---|---|---|---|---|
| `GET /api/projects` | No body. Query `cursor`, `limit` (section 6.2) | `{ projects: { id, title, state, clipLengthMs, owned }[], nextCursor }` | 200 | REQ-STU-001, REQ-SEC-022 | BS-T05 |
| `POST /api/projects` | `{ title, catalogId?, cast? }`. Invite cookie required when a clip is processed | `201 { project }` | 201, 400, 401, 429 | REQ-ING-001, REQ-ING-005, REQ-ING-007, REQ-STU-020 | BS-T05 |
| `POST /api/projects/[id]/upload-url` | `{ contentType, sizeBytes }` | `{ url, key, expiresInSeconds: 300 }` | 200, 400, 404 | REQ-SEC-006, REQ-ING-001 | BS-T05 |
| `GET /api/projects/[id]` | No body | `{ project, cues, schedule, stages }` | 200, 404 | REQ-STU-001, REQ-SEC-018, REQ-SEC-022 | BS-T05 |
| `DELETE /api/projects/[id]` | No body | `204` | 204, 404 (not owner, repeated delete, or published or demo project), 409 (run active, `E_STATE_ILLEGAL_TRANSITION`) | REQ-SEC-010, REQ-SEC-019, REQ-STU-024 | BS-T05 |
| `PATCH /api/projects/[id]` | `{ voiceId?, speakingRate?, cast? }`. `voiceId` must be in `POLLY_VOICE_IDS` | `{ project, schedule }`. Re-measures every cue first | 200, 400, 401, 404, 429 | REQ-STU-012, REQ-STU-018, REQ-STU-019, REQ-STU-020, REQ-SCH-001, REQ-SEC-007 | BS-T08 |
| `POST /api/projects/[id]/analyze` | `{ retry?, shotIds? }` | `202 { run }` | 202, 400, 401, 404, 409 (run already active, `E_STATE_ILLEGAL_TRANSITION`), 429 | REQ-STU-023, REQ-DRF-013, REQ-SEC-007 | BS-T06 |
| `POST /api/projects/[id]/analyze/cancel` | No body | `202 { run }` with `cancelRequested` | 202, 404, 409 (no active run) | REQ-STU-025 | BS-T06 |
| `GET /api/projects/[id]/analysis` | No body | `{ stages: StageRecord[] }`, one per stage with state, error code, failed shot ids and times | 200, 404 | REQ-STU-006, REQ-A11Y-007 | BS-T06 |
| `POST /api/projects/[id]/cues/[cueId]/transition` | `{ action, version, idempotencyKey, text?, note?, currentMeasureHash? }` | `{ cue, decisions, schedule }` | 200, 400, 401 (`E_AUTH_INVITE` for a visitor), 404, 409 (`E_STATE_ILLEGAL_TRANSITION`, `E_MEASURE_STALE`, `E_PAUSE_DOES_NOT_FIT`, `E_VERSION_CONFLICT`), 429 (`E_RATE_LIMITED`, and the paid re-measure of an edit) | REQ-REV-003, REQ-REV-014, REQ-REV-017, REQ-REV-018, REQ-STU-005, REQ-STU-027 | BS-T08 |
| `PATCH /api/projects/[id]/speech` | `{ version, spans: { id?, start, end }[] }` | `{ speech, schedule }` | 200, 400, 404, 409 (`E_VERSION_CONFLICT`) | REQ-SPC-005, REQ-SPC-006, REQ-AUD-006 | BS-T09 |
| `POST /api/projects/[id]/schedule` | `{}` | `{ schedule }` | 200, 404 | REQ-STU-003, REQ-SCH-013 | BS-T09 |
| `GET /api/projects/[id]/cues/[cueId]/audio` | No body | `{ url, expiresInSeconds: 300 }` for the object whose key matches the cue's `measuredHash`. The route never renders and makes no paid call | 200, 404, 503 (`E_AUDIO_UNAVAILABLE`) | REQ-STU-010, REQ-STU-014, REQ-STU-015, REQ-STU-016, REQ-SEC-006, REQ-EXP-006 | BS-T11 |
| `POST /api/projects/[id]/cues/[cueId]/flag` | `{ idempotencyKey }` | `201 { decision }` with action `flag` | 201, 404, 429 | REQ-STU-011, REQ-STU-017, REQ-AUD-001, REQ-SEC-021 | BS-T11 |
| `POST /api/projects/[id]/export` | `{ includeMix: boolean }` (mix adds the gated Polly render) | `{ vtt, sidecar, mix }`, each a presigned URL or `null` | 200, 400 (`E_VALIDATION` when no approved or extended cue exists, or a body error), 401 (`E_AUTH_INVITE`, when `includeMix` is true), 404, 409 (`E_EXPORT_BLOCKED`), 429 (`E_CAP_EXCEEDED` or `E_RATE_LIMITED`, when `includeMix` is true) | REQ-EXP-001, REQ-EXP-003, REQ-EXP-006, REQ-EXP-011, REQ-SEC-007 | BS-T11 |
| `GET /api/projects/[id]/audit` | Query `format=json` for the redacted download | `{ decisions }` (redacted when `format=json`) | 200, 404 | REQ-AUD-001, REQ-AUD-004, REQ-AUD-005 | BS-T12 |

All endpoints use the conventions in section 6. Audio URLs expire after 300 seconds (REQ-SEC-006, Assumption A-16) and are never stored in the project record. A repeated delete returns `E_NOT_FOUND` (404), because the project no longer exists, and so does a delete by a non-owner.

### 6.2 Bounds (Assumption A-14)

Every value below is a starting bound to be measured. Requests above a bound return `E_VALIDATION` (400) before any work starts (REQ-SEC-005).

| Route | Maximum body | Field limits | List page size |
|---|---|---|---|
| `POST /api/projects` | 4 KB | `title` 1 to 120 characters. `cast` at most 20 names of at most 60 characters (REQ-STU-020) | not a list |
| `POST .../upload-url` | 1 KB | `contentType` one of `video/mp4`, `video/webm`. `sizeBytes` integer from 1 to the REQ-ING-003 maximum | not a list |
| `PATCH /api/projects/[id]` | 4 KB | `voiceId` from `POLLY_VOICE_IDS`. `speakingRate` from 0.5 to 2.0 | not a list |
| `POST .../analyze` | 8 KB | `shotIds` at most 500 entries of at most 64 characters | not a list |
| `POST .../transition` | 4 KB | `text` 1 to 500 characters. `note` at most 280 characters. `idempotencyKey` at most 64 characters | not a list |
| `PATCH .../speech` | 16 KB | `spans` at most 500 entries, `start` and `end` integers in milliseconds | not a list |
| `POST .../flag` | 1 KB | `idempotencyKey` at most 64 characters | not a list |
| `GET /api/projects`, `GET .../audit` | no body | `limit` default 50, maximum 100 | 50 per page |
| `GET /api/projects/[id]` | No body. Any body returns `E_VALIDATION` (400) | none | not a list |
| `DELETE /api/projects/[id]` | No body. Any body returns `E_VALIDATION` (400) | none | not a list |
| `POST .../analyze/cancel` | No body. Any body returns `E_VALIDATION` (400) | none | not a list |
| `POST .../schedule` | `{}` only. Any other body returns `E_VALIDATION` (400) | none | not a list |
| `GET .../analysis` and `GET .../cues/[cueId]/audio` | No body. Any body returns `E_VALIDATION` (400) | none | not a list |
| `POST .../export` | `includeMix` boolean. Body at most 1 KB | none | not a list |

### 6.3 Write rate limit

Every write route accepts 30 requests per minute per session (REQ-SEC-024, Assumption A-20). A request over the limit returns `E_RATE_LIMITED` with status 429, a retry after 60 seconds, and the message "Too many requests. Wait a minute." The daily generation cap uses `E_CAP_EXCEEDED` only (section 6, generation gate).

## 7. Demo mode

`/demo` loads a JSON bundle generated from a real pipeline run on a `published/` clip (shots, speech, read-aloud blocks, cues with statuses, schedule). It uses `MemoryRepository` and `FakeMeasurer` backed by stored durations. No network call is made. Any hand-written sample data is labeled "Sample" (REQ-DEM-002, REQ-DEM-007). The bundle is created only after a real run exists (task T-026). Edits in demo mode happen in memory only, and nothing is saved (Assumption A-18).

## 8. Playback of descriptions

Browsers do not natively support `<track kind="descriptions">` (W3C H96). The studio plays described audio with a custom player that:

1. Loads the WebVTT cues and the rendered Polly audio per cue.
2. Plays each cue audio at its scheduled start by watching `timeupdate` and a short look-ahead timer.
3. For `extended` cues, pauses the video, plays the cue, then resumes. The fallback artifact is this Booth player on `/app/[projectId]/export` (REQ-EXP-007). Decision D-004 decides only whether a standalone snippet also ships (task BS-T10).
4. Shows captions and a transcript of descriptions (REQ-A11Y-009).

## 9. Accessibility approach

Semantic landmarks, a skip link, headings in order, labeled controls, visible focus, 24 by 24 minimum targets, reduced motion, 320 pixel reflow, polite live region for progress and schedule changes. Automated checks (axe) and a manual keyboard pass are recorded in `evidence/a11y/`. Each record lists the tool and version, the date, the routes covered, violations by impact, and each manual check marked done or not done (REQ-A11Y-011). The record never claims conformance (REQ-A11Y-008, REQ-A11Y-012, REQ-PRD-002, REQ-PRD-008). The checks use WCAG 2.2 AA as their reference (REQ-A11Y-018). Contrast is 4.5 to 1 for text and 3 to 1 for large text and UI boundaries, in both themes (REQ-A11Y-013). Dialogs keep and return focus (REQ-A11Y-014). Form errors link to their inputs with `aria-describedby` and are announced assertively (REQ-A11Y-015, REQ-A11Y-016).

**Instruction-like text (REQ-SEC-023, Assumption A-19).** Cue text that contains any of these phrases, compared case-insensitively, is flagged for review and shown as text: "ignore previous", "ignore all", "system prompt", "approve all", "reject all", "api key", "access key", "http://" and "https://". The studio never acts on the text.

## 10. Testing

| Layer | Tool | Scope |
|---|---|---|
| Component | Vitest, Testing Library | roles and names, no class-name assertions |
| Accessibility | axe in tests, manual keyboard pass | primary routes and the review state |
| End to end | Playwright | create (fake drafter), review, schedule, export, keyboard only |
| API | Vitest with MemoryRepository | validation, gate, error mapping |

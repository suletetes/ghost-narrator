# Design: Booth studio

**Version:** 0.1
**Status:** Pre-alpha. Design only.
**Parent design:** `.kiro/specs/ghost-narrator/design.md`. UI design system: `ghost-narrator-ui/ui.md` (version 0.2, task T-019).

## 1. Stack

Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4 with CSS-first tokens, shadcn/ui with `@base-ui/react` primitives. Hosted on Vercel. Backend calls go to AWS from route handlers using short-lived credentials from an IAM role assumed through OIDC, never stored keys (REQ-SEC-001, REQ-SEC-011).

## 2. Structure (planned)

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
  components/
    timeline/             Timeline, TimelineList (text equivalent), Playhead
    cues/                 CueList, CueRow, ReviewPanel
    progress/             StageList
    ui/                   shadcn primitives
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
- Mutations are idempotent by a client-supplied key stored with the decision.

## 4. Timeline component

- Renders on a single time axis. Lanes: speech, read-aloud, cues, pauses.
- Each block has a text label and a pattern or icon in addition to color, so status is not color only.
- A visually hidden but real `TimelineList` (an ordered list) gives the same information and is also shown on request. It is the text equivalent for REQ-A11Y-005.
- Keyboard: arrow keys move between blocks in time order, Enter opens the review panel for a cue, `[` and `]` nudge the playhead by 100 ms, Shift multiplies by 10. Focus never moves on its own after updates.

## 5. Review panel

Shows cue text (editable), measured duration, placement window, confidence, source frame thumbnail with alt text, critic findings, and the actions allowed by the lifecycle table for the current status. Disallowed actions are not rendered. A short reason is shown when the action list is empty.

## 6. API conventions

| Concern | Rule |
|---|---|
| Validation | Zod schemas with explicit bounds on every body (REQ-SEC-005, REQ-SEC-015) |
| Errors | `{ error: { code, message, correlationId } }`. Code from the umbrella taxonomy |
| Status mapping | `E_VALIDATION` 400, `E_AUTH_INVITE` 401, `E_NOT_FOUND` 404, `E_STATE_ILLEGAL_TRANSITION` 409, `E_EXPORT_BLOCKED` 409, `E_CAP_EXCEEDED` 429, `E_FFMPEG` and `E_VISION_*` and `E_POLLY` 502, `E_INGEST_*` 422 |
| Generation gate | `lib/gate.ts` runs before any Bedrock, Polly or Lambda call (REQ-SEC-007) |
| Upload | Presigned PUT, one key, content type and size limits, short expiry (REQ-SEC-006) |
| Headers | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors` in `next.config` (REQ-SEC-008) |

### 6.1 Endpoints

| Method and path | Purpose | REQ ids | Task |
|---|---|---|---|
| `GET /api/projects` | List projects owned by the current session, plus published projects, with status and clip length (design section 9.1) | REQ-STU-001 | BS-T05 |
| `POST /api/projects` | Create a project from an upload or a demo-clip catalog id, with an optional cast list | REQ-ING-001, REQ-ING-007, REQ-ING-005 | BS-T05 |
| `DELETE /api/projects/[id]` | Remove the project, its video, frames, audio, exports and records | REQ-SEC-010, REQ-SEC-016 | BS-T05 |
| `PATCH /api/projects/[id]` | Save project settings: Polly voice, speaking rate and cast list (REQ-STU-020). Triggers re-measure and reschedule | REQ-STU-012, REQ-STU-018, REQ-STU-019, REQ-SCH-001, REQ-SCH-015 | BS-T08 |
| `PATCH /api/projects/[id]/speech` | Correct speech spans. Recomputes gaps and writes an audit record | REQ-SPC-005, REQ-SPC-006 | BS-T09 |
| `GET /api/projects/[id]/cues/[cueId]/audio` | Return a short-lived presigned GET URL for the rendered cue audio | REQ-STU-010, REQ-STU-014, REQ-STU-015, REQ-STU-016, REQ-EXP-006 | BS-T11 |
| `POST /api/projects/[id]/cues/[cueId]/flag` | Record that a listener marked a cue for review. Audit only | REQ-STU-011, REQ-STU-017, REQ-AUD-001 | BS-T11 |
| `GET /api/projects/[id]/audit` | Return the append-only decision list. `?format=json` returns the redacted download | REQ-AUD-001, REQ-AUD-004, REQ-AUD-005 | BS-T12 |

All endpoints use the conventions in section 6. Audio URLs expire after a few minutes and are never stored in the project record. Deletion is idempotent and returns 404 only when the project never existed.

## 7. Demo mode

`/demo` loads a JSON bundle generated from a real pipeline run on a `published/` clip (shots, speech, read-aloud blocks, cues with statuses, schedule). It uses `MemoryRepository` and `FakeMeasurer` backed by stored durations. No network call is made. Any hand-written sample data is labeled "Sample" (REQ-DEM-002, REQ-DEM-007). The bundle is created only after a real run exists (task T-026).

## 8. Playback of descriptions

Browsers do not natively support `<track kind="descriptions">` (W3C H96). The studio plays described audio with a custom player that:

1. Loads the WebVTT cues and the rendered Polly audio per cue.
2. Plays each cue audio at its scheduled start by watching `timeupdate` and a short look-ahead timer.
3. For `extended` cues, pauses the video, plays the cue, then resumes. Whether this is shipped as a player snippet or only inside Booth is Decision D-004 (task BS-T10).
4. Shows captions and a transcript of descriptions (REQ-A11Y-009).

## 9. Accessibility approach

Semantic landmarks, a skip link, headings in order, labeled controls, visible focus, 24 by 24 minimum targets, reduced motion, 320 pixel reflow, polite live region for progress and schedule changes. Automated checks (axe) and a manual keyboard pass are recorded in `evidence/` with the date and scope. The record never claims conformance (REQ-A11Y-008, REQ-A11Y-011, REQ-A11Y-012, REQ-PRD-002, REQ-PRD-008).

## 10. Testing

| Layer | Tool | Scope |
|---|---|---|
| Component | Vitest, Testing Library | roles and names, no class-name assertions |
| Accessibility | axe in tests, manual keyboard pass | primary routes and the review state |
| End to end | Playwright | create (fake drafter), review, schedule, export, keyboard only |
| API | Vitest with MemoryRepository | validation, gate, error mapping |

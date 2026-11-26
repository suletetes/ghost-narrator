# Live browser sweep, 2026-11-26

Target: `https://ghost-narrator.vercel.app` (production alias), after commit `3fa26a0`.
Method: real Chromium driven through the in-app browser, plus clean HTTP clients for logged-out checks. Every page was checked for DOM content, console errors, failed requests, and Lighthouse accessibility/best-practices/SEO.

## Routes

All returned 200 with HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` and a nonce-based CSP: `/`, `/about`, `/demo`, `/app`, `/states`, `/usher`, `/api/session`, `/api/projects`, `/icon.svg`, `/apple-icon.png`. No console errors or failed requests on any page.

Lighthouse on `/`, `/about`, `/app`: accessibility 1, best practices 1, SEO 1. One transient contrast warning on `/app` did not reproduce on two reloads.

## Interactions exercised in the live app

| Area | Result |
|---|---|
| Invite gate | Wrong code 401; correct code 200, session becomes `describer`, token rotates. Logged-out writes return `E_AUTH_INVITE` 401 |
| Project create | Title + 80 s clip uploaded through the UI; project moved `CREATED` → `DRAFTED` |
| Analysis | All eight stages reached `done` on a live clip; 23 drafts with model id and prompt version in provenance |
| Cancel analysis | Running analysis cancelled; stage becomes `cancelled` and a "Retry from the failed stage" action appears |
| Cue review | Approve, edit text, reject with reason, restore, and all six status filters work; counts and export block update |
| Settings | Voice and speaking-rate change saved and cues re-measured |
| Player | Timeline, read-aloud blocks, frame navigation, speech map |
| Speech map | Added span, edited end time, saved; API confirms the new speech span |
| Listen mode | Video loads (readyState 4), play/pause, next-cue jump to 62.640 s, transcript, flag writes one audit record |
| Export | Blocked while an approved cue is unplaced; blocked with no approved cues; valid WebVTT and sidecar JSON; optional audio mix produced a playable 64 KB M4A |
| Audit log | Downloadable table records approve, edit, reject and flag in order |
| Command palette | Ctrl/Cmd+K opens, filters, Enter navigates, Escape closes |
| Keyboard map | `?` lists shortcuts; `A` approves in demo, Lengthen lengthens a gap |
| Scheduler demo | Slider move changed Placed → Unplaced; "Allow an extended pause" produced a labelled 3 s pause |
| States page | Retry, Copy details and Retry shot 6 buttons produce status text; FAQ accordions on About open |
| Project deletion | Deleted a test project; API confirms `E_NOT_FOUND` 404 afterwards |
| Visitor access | Published-page routes open; a non-owned project returns 404; create/analyze/export return 401 |

## Findings fixed during the sweep

1. The audio mix file is an M4A (`ftypM4A`), but the export panel labelled it `.mp3`. Label corrected.
2. The home and About pages said the deployed pipeline was "Built, not deployed" and that G1 was not measured. Both pages now say "Live" with accurate scope text; the status test was updated.
3. The temporary browser-test invite code was replaced with a fresh random code set only in Vercel Production. This was a test-credential rotation, not a product change.

## Verification after fixes

Full suite: 1735 passed, 63 skipped, 164 files. `style:check` and `links:check` pass. Lighthouse scores unchanged. The deployed pages show "Live", the export panel shows `.m4a`, and the old test invite code is rejected.

## Still requires a person

G1 WebVTT cue approval by a human describer, G2 human rating of at least 20 cues, G3 owner confirmation, G6 cost from the AWS bill, public GitHub repo, demo video, and Devpost submission. This sweep does not replace any of those gates.

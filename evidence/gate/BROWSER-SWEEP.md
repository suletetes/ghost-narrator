# Live browser sweep, 2026-11-26

Target: `https://ghost-narrator.vercel.app` (production alias), after commit `3fa26a0`.
Method: real Chromium driven through the in-app browser, plus clean HTTP clients for logged-out checks. Every page was checked for DOM content, console errors and failed requests; Lighthouse accessibility, best practices and SEO were run on `/`, `/about` and `/app`. No raw browser or Lighthouse log file was saved; the findings below are the record.

## Routes

All returned 200 with HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` and a nonce-based CSP: `/`, `/about`, `/demo`, `/app`, `/states`, `/usher`, `/api/session`, `/api/projects`, `/icon.svg`, `/apple-icon.png`. No console errors or failed requests on any page.

Lighthouse on `/`, `/about`, `/app`: accessibility 1, best practices 1, SEO 1. One transient contrast warning on `/app` did not reproduce on two reloads.

## Interactions exercised in the live app

| Area | Result |
|---|---|
| Invite gate | Wrong code 401; correct code 200, session becomes `describer`, token rotates. Logged-out writes return `E_AUTH_INVITE` 401 |
| Project create | Title + 80 s clip uploaded through the UI; project moved `CREATED` → `DRAFTED` |
| Analysis | All eight stages reached `done` on the 40 s `g3-clip.mp4`; 23 drafts with model id and prompt version in provenance (`evidence/gate/g3/analysis.json`). The separate 80 s run produced 15 cues (`evidence/gate/g1/`) |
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

## Second sweep: previously untested surfaces, 2026-11-26

Run with Playwright against the production alias using Chromium, Firefox and WebKit, plus real footage and API boundary tests.

### Cross-browser and mobile

| Check | Result |
|---|---|
| Six routes on all three engines, desktop 1280x800 and mobile 375x812 | All 200, no console errors, no horizontal overflow on any page |
| Mobile Menu button | Opens and shows Home, Demo, Projects, About on all three |
| Wrong invite code | 401 on Firefox and WebKit |
| Command palette | Ctrl+K on Chromium/Firefox, Meta+K on WebKit opens Command menu |
| Real offline (browser context set offline) | Offline banner appears and clears on reconnect in all three engines; offline navigation fails as expected. Earlier WebKit "not shown" was a timing artifact of the first script |

All `net::ERR_ABORTED`, `NS_BINDING_ABORTED` and "Load request cancelled" entries were requests aborted by navigating to the next page, not application failures.

### API boundaries

| Check | Result |
|---|---|
| 11 rapid wrong invite attempts | First 10 return 401; 11th returns 429 with `Retry-After: 60` |
| Oversized upload (501 MB) | 400 `E_VALIDATION` on `sizeBytes` |
| Invalid content type, zero size | 400 `E_VALIDATION` |
| Valid upload-url request | 200 with a presigned URL |
| Empty title, 121-character title, extra body key | 400 `E_VALIDATION` |
| 501 shot ids | 400 `E_VALIDATION` |
| Unknown cue id, 65-character idempotency key | 400 `E_VALIDATION` |
| Cue extend where a pause cannot fit | 409 `E_PAUSE_DOES_NOT_FIT` (coded, no crash) |

### Real footage through the live pipeline

Two public CC0 samples were fetched and used as real encoded video, not authored colour cards.

- 5 s `flower.mp4`: uploaded, all eight stages done in 6.2 s. Draft: "A close-up of a small red flower with a yellow center, surrounded by purple and green leaves." Approval worked; export correctly blocked because a single 5 s shot has no dialogue gap.
- 65 s clip built from the two real samples with silent audio: all eight stages done in about 28 s with seven accurate drafts. Approving all seven produced five placed cues and two unplaced; extend of the two unplaced returned `E_PAUSE_DOES_NOT_FIT`.
- Final 65 s run approving one placeable cue: export 200. WebVTT (352 bytes) contained the exact cue text with timestamp `00:00:35.040 --> 00:00:49.944`; sidecar JSON valid; audio mix 151 KB `audio/mp4`.
- The audio mix was decoded in-browser: 80.016 s, mono, 48 kHz, peak 0.395, RMS 0.0136, with 160,131 non-zero samples out of 3,840,766 - valid, non-silent audio. A human ear has not judged quality.

## Still requires a person

G1 WebVTT cue approval by a human describer, G2 human rating of at least 20 cues, G3 owner confirmation, G5 owner confirmation of the recorded Bedrock call, G6 cost from the AWS bill, public GitHub repo, demo video, and Devpost submission. See [`docs/GATE.md`](../../docs/GATE.md), [`g1/report.md`](g1/report.md), [`g2/PROVISIONAL-CUE-REVIEW.md`](g2/PROVISIONAL-CUE-REVIEW.md), [`g3/report.md`](g3/report.md) and [`g5/RUN-LOG.md`](g5/RUN-LOG.md). This sweep does not replace any of those gates.

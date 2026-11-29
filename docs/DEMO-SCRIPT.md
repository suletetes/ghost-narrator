# Demo script

**Status:** Script and shot list. Nothing is recorded or uploaded. The recording and the public upload are owner items (T-034). The video must be public on YouTube and under 3 minutes (REQ-DEM-005). Target length 2:55. Every segment below shows behaviour that exists in the repository on the day of checking (2026-11-13). If a segment stops working before recording, cut it and shorten the video.

## Clips and data

| Clip | Why | Source |
|---|---|---|
| Demo bundle | The Booth demo page still shows the labelled sample; real pipeline runs now exist in `evidence/gate/BROWSER-SWEEP.md` | `apps/booth/src/fixture-bundle.ts`. The demo page says it is a sample, not a pipeline run |
| Clip A: silent film with title cards | Would show title cards read aloud | Not chosen. Owner decision D-011, task T-026. Not in this script |
| Clip B: clip with real speech | Would show the speech guarantee | Not chosen. Owner decision D-011, task T-026. Not in this script |

If T-026 produces a real demo bundle before recording, the owner adds a title-card and speech segment and records the commit and date of that run.

## What the script can show

Checked against `apps/booth/app`, `apps/booth/components` and `apps/booth/e2e` (Playwright tests, 20 passed on 2026-11-14, see `evidence/a11y/README.md`). The journeys run against a mocked server, so a recording must say which data it uses.

| Segment | Exists | Note |
|---|---|---|
| Demo page with the labelled sample | Yes | Shows "No recorded demo bundle yet" and the sample. Real runs exist but the demo stays a labelled fixture. Edits stay in memory and are not saved |
| Create a project and upload a clip | Yes in the UI | Real upload needs the deployed S3 bucket and CORS (owner, deploy). The recording must not claim a real run unless one happened |
| Review: approve with Enter | Yes | Journey `review` in `apps/booth/e2e/journeys.spec.ts` |
| Schedule: timeline and voice and rate save | Yes | Journey `schedule`. The timeline shows the placed cue |
| Export: WebVTT and sidecar links | Yes | Journey `export`. Export takes approved cues only |
| Live drafting from the worker | Recorded | Real clips drafted in the deployed worker; see `evidence/gate/BROWSER-SWEEP.md` |
| Title card reading on real clips | Recorded | 8 of 8 exact cards in `evidence/gate/g3/`; owner confirmation still open |
| Speech map on a real clip | Recorded | Live speech-map edits are in `evidence/gate/BROWSER-SWEEP.md` |
| Gap drag | No | Specified in the removed `ghost-narrator-ui/ui.md` (UD-022), replaced by `docs/adr/0009-visual-identity.md` and `tokens.css` at the repository root. Not built. Do not show |
| Extended pause | Not in this script | The code exists and unit tests cover it. `core/src/pauses.ts` places the pauses, `core/src/webvtt/serialize.ts` writes one NOTE block per pause, and `apps/booth/components/player/player-logic.ts` keeps the video paused until the audio of an extended cue ends. Tests: `core/test/pauses.test.ts`, `apps/booth/test/player.test.tsx`. No journey in `apps/booth/e2e` covers it. Add it only after a journey covers it. Whether to show it is the owner's decision |
| Listen mode | Not in this script | The code exists, but no journey covers it. Add it only after a journey covers it |
| Kiro artifacts | Yes, as files | Show the files in `.kiro/`. Do not show a Kiro hook or agent run, because none is recorded (see `evidence/README.md`) |

## Shot list and script

| Time | Screen | Narration | Must exist |
|---|---|---|---|
| 0:00 to 0:15 | Booth home page | Many videos have no audio description. Writing one by hand is slow. | Home page |
| 0:15 to 0:35 | Demo page with the labelled sample | This is a sample, not a pipeline run. The page says so. | Demo page |
| 0:35 to 1:05 | Studio: project list, create a project | A describer creates a project and gives it a title. Upload is the step that needs the deployed bucket. | Create project |
| 1:05 to 1:35 | Studio review panel | The describer approves a line with the keyboard. Only approved lines go on. | Review panel, approve |
| 1:35 to 2:05 | Studio timeline | The approved cue is placed on the timeline. Voice and rate save, and the save is announced. | Timeline, schedule, settings |
| 2:05 to 2:30 | Export page | The export lists the WebVTT and sidecar links. The file holds approved cues only. | Export |
| 2:30 to 2:55 | Repository files | The specs, steering, hooks and property tests are in the repository. The honest status is in the README. | `.kiro/`, README |

## Narration rules

- Use the honest claim from the README, word for word.
- Say "supports a WCAG 1.2.5 workflow". Do not say the product makes a video WCAG compliant. Do not say it conforms to any standard.
- Quote no statistic that is not in `docs/COST.md` with a Verified status, or in the README with a source and date.
- Do not show or mention features marked Planned or Not built.
- Do not show account IDs, keys, presigned URLs or console pages that show them.
- Do not say a draft came from a live model run unless a run is recorded in `evidence/`.

## Checklist before recording (owner)

- [x] Deployed URL works logged out (T-033 closed 2026-11-25; verified in `evidence/gate/BROWSER-SWEEP.md`)
- [ ] Demo data is the labelled sample, or comes from a real pipeline run with the date and commit recorded (T-026, D-011)
- [ ] Clip provenance and license are shown in the repository, if a film is used
- [ ] Keyboard flow and screen reader flow rehearsed (T-032, not done)
- [ ] Captions added to the video
- [ ] Length checked under 3:00
- [ ] Public upload done by the owner (T-034)

## Two minute cut, added 2026-11-24

This is a shorter alternative to the shot list above. It follows the same honesty rules and the same checklist. Use it if you need a tighter video. The segment table above remains the source of truth for what exists in the repository.

| Time | Screen | Narration |
|---|---|---|
| 0:00 to 0:15 | A short clip with speech and a title card | People who are blind cannot see a video. Audio description solves that, but writing it by hand means watching, drafting, checking gaps and re-timing. |
| 0:15 to 0:35 | The README guarantee | Ghost Narrator drafts one description per shot. A describer approves every line. A deterministic scheduler keeps each line off speech and off title cards read aloud. |
| 0:35 to 1:10 | Booth: project list, labeled demo project, three panes, status chips, approve, audit list | Only a person can change a status. The model drafts. The human authors. |
| 1:10 to 1:40 | Scheduler widget on the home page | This runs the same core scheduler in the browser. Polly audio length sets duration, not word count. A cue that does not fit becomes a labeled pause or stays unplaced with a reason. |
| 1:40 to 2:00 | Export page, WebVTT in a text editor, sidecar JSON | The export holds approved cues only. The product supports a WCAG 1.2.5 workflow and does not claim conformance. It is pre-alpha; real clips have been run through the pipeline and the remaining gates need human review. |

End on the public repo URL and the words "Frankenstein category". Keep the video under three minutes, public on YouTube, with no third-party music or trademarks. Map each segment to a judging criterion: the first 15 seconds cover Potential Impact, the studio and scheduler cover Technological Implementation and Innovation, the coherent three-pane layout covers Design, and the whole video covers Presentation.

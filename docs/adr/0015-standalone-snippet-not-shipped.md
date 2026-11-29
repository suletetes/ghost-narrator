# ADR 0015: Extended cue playback in the Booth player only

- **Status:** Accepted (planner decision 6, booth-studio tasks BS-T10). The owner may override it.
- **Date:** 2026-11-13
- **Owner:** suletetes
- **Related:** decision D-004, REQ-EXP-005, REQ-EXP-007, REQ-STU-014, REQ-A11Y-009, task BS-T10

## Context

Extended cues need the video to stop while the description plays (REQ-STU-014). Two places could play
them: the Booth player, and a standalone snippet file that a viewer downloads. A second path doubles the
browser testing and the places where playback can go wrong.

## Decision

Only the Booth player plays described audio. No standalone snippet ships in this build. The player is
`apps/booth/components/player/`. A standard cue starts 250 ms before its scheduled start, so its audio is
ready on time. An extended cue has no lead. It starts on the first time update at or after its pause time,
then pauses the video, plays the cue audio, and resumes the video when the audio ends (REQ-STU-014). The
pause therefore never comes before the pause time. If the audio of an extended cue cannot play (for example
after its link expires), the player resumes the video, so the video is not left paused. Browsers fire `timeupdate` about 4 to 66 times a second
([MDN, HTMLMediaElement: timeupdate event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/timeupdate_event)),
so the video can run up to about 250 ms past the pause time before it stops. Captions and a transcript are
shown next to the video (REQ-A11Y-009).

## Consequences

- The Booth player is mounted by Listen mode (`apps/booth/components/listen/ListenMode.tsx`), which the studio view (`apps/booth/components/studio/StudioView.tsx`) renders. REQ-EXP-007
  also needs the export page to explain the H96 limit and to mount or link the player. As of 2026-11-25 the export
  page does both through "Listen to the described track" (`ExportPanel.tsx`), so REQ-EXP-007 is met. This sentence
  records the 2026-11-13 decision context.
- A viewer needs the Booth to hear the descriptions in this build.
- The player relies on `timeupdate` and a 250 ms look-ahead for standard cues. It has no native text track
  for descriptions, because browsers do not support `<track kind="descriptions">` (W3C H96). The player
  shows the same text as a transcript, so the text does not depend on playback.

## Sidecar format

The export writes a sidecar record for the extended cues, because standard players do not pause the video
(REQ-EXP-005, REQ-EXP-011). The schema is `ExtendedSidecar` in the umbrella design, section 3.1, and in
`core/src/webvtt/serialize.ts`.

- `schemaVersion`: the number `1`.
- `pauses`: one entry per extended cue, sorted by `atMs` and then by `cueId`. Each entry has:
  - `cueId`: the cue id, as a string.
  - `atMs`: the pause time, in integer milliseconds from the start of the video.
  - `durationMs`: the length of the pause, in integer milliseconds.
- The file is UTF-8 JSON.

```json
{
  "schemaVersion": 1,
  "pauses": [{ "cueId": "cue-12", "atMs": 6000, "durationMs": 2500 }]
}
```

`toSidecar` in core builds this record from the schedule's pauses. The export route in
`apps/booth/lib/export.ts` writes it as pretty-printed JSON to `projects/<projectId>/exports/export.sidecar.json`.
`serializeSidecar` in core writes the same fields with a final newline, but the route does not call it.

The umbrella design names the file `<projectId>.extended.json`. The route uses a different name. This ADR
keeps the name the route writes. Choosing one name is a decision for the owner or for BS-T11.

## Not decided here

Whether a standalone snippet is ever shipped. That needs a new decision (D-004) from the owner.

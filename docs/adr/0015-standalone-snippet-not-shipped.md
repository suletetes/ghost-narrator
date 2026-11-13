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
`apps/booth/components/player/`. It starts each cue at its scheduled start. For an extended cue it pauses
the video, plays the cue audio, and resumes the video when the audio ends. Captions and a transcript are
shown next to the video (REQ-A11Y-009).

## Consequences

- REQ-EXP-007 is met by the player route. The export page (BS-T11) links to it as the fallback.
- A viewer needs the Booth to hear the descriptions in this build.
- The player relies on `timeupdate` and a 250 ms look-ahead. It has no native text track for
  descriptions, because browsers do not support `<track kind="descriptions">` (W3C H96). The player
  shows the same text as a transcript, so the text does not depend on playback.
- The sidecar format is the extended pause list written by the export (`serializeSidecar`).

## Not decided here

Whether a standalone snippet is ever shipped. That needs a new decision (D-004) from the owner.

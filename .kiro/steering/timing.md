---
inclusion: always
---

# Timing steering

The scheduler in `core/` is the heart of the product. These rules protect it.

## Model of time

- All times are integer milliseconds in code. Seconds appear only in UI text and WebVTT output.
- A `Gap` is a span of the timeline with no speech and no read-aloud block (umbrella design section 4). Placed cues are fitted into gaps with the margin on each side, including between two placed cues (REQ-SCH-019).
- A cue has a measured duration: the rendered Amazon Polly audio length (REQ-SCH-001). Speech marks give word timing only. Never estimate from word count in the scheduler. Word count is allowed only for a pre-check in the UI, labeled as an estimate.

## Reading time reference

A 35-word title card takes about 13 seconds to read at 160 words per minute. The same card may be on screen about 16 seconds. This is why a card needs its own read-aloud block and why descriptions must not overlap it.

## Detection settings (unverified)

Status: Assumption. The numbers come from the project brief. No clip name, command, log or date is stored under `evidence/`, and they were not re-measured in this repository (GAP-038). Re-run the four thresholds on a named clip and save the output before treating them as measured.

Scene filter on a 120 second clip: threshold 0.08 gave 163 false cuts, 0.15 gave 28, 0.25 gave 17, 0.35 gave 12. Near-duplicate cuts cluster within 0.3 seconds, so merge cuts closer than about 1 second. Default to a threshold in the 0.25 to 0.35 range and expose it.

Title cards: black spans plus luma. On one Nosferatu clip, black spans of 2.3 and 16.2 seconds were English title cards.

## Placement policy

When a cue does not fit its gap, in this order. The pure scheduler does step 1 and returns the reason and the options. The studio does steps 2 and 3 with a human, because a pure function cannot ask a model:

1. Shift within tolerance of its anchor (scheduler).
2. Ask the critic to shorten it, then measure again (studio, as a new draft that replaces the cue).
3. Mark it `extended`: the video pauses (WCAG 1.2.7), counted against the pause maximum and the project budget (REQ-SCH-009, REQ-REV-017). The video pauses (REQ-STU-014).
4. Leave it unplaced for a human.

## Invariants (see design.md for the ten properties)

- No overlap among speech, read-aloud blocks and cues.
- Every standard cue lies inside a gap with at least the configured margin.
- Cue order matches shot order.
- Scheduling is deterministic and idempotent.
- Total extended pause time stays under budget, each pause under its maximum.
- Draft and rejected cues never appear in the schedule or exports.

Any change to `core/` scheduling code requires the property tests to run (hook `pbt-on-core-change`).

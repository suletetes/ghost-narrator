import { DEFAULT_SCHEDULER_CONFIG } from "@ghost-narrator/core";
import { measureHash } from "./hash-placeholder";
import type { Cue, ReadAloud, SchedulerConfig, Shot, SpeechSpan } from "@ghost-narrator/core";

/** Shown wherever the bundle is shown. No recorded run exists, so this must not say otherwise. */
export const BUNDLE_LABEL = "Fixture data, not a recorded run";

export interface StoredBundle {
  label: string;
  title: string;
  durationMs: number;
  voiceId: string;
  speakingRate: number;
  speech: SpeechSpan[];
  readAloud: ReadAloud[];
  shots: Shot[];
  cues: Cue[];
  config: SchedulerConfig;
}

const VOICE_ID = "fixture-voice";
const RATE = 1;

function draft(id: string, shotId: string, text: string, anchor: number, duration: number): Cue {
  return {
    id,
    shotId,
    text,
    anchor,
    duration,
    status: "draft",
    confidence: 0.8,
    source: "shot",
    measuredHash: measureHash(text, VOICE_ID, RATE),
  };
}

/**
 * A small invented sample. The cue text is original and written for this project.
 * Cue c3 sits inside speech, so it cannot be placed once approved. Cue c5 carries a
 * duration measured for different text, so approving it is refused until it is measured again.
 */
export const FIXTURE_BUNDLE: StoredBundle = {
  label: BUNDLE_LABEL,
  title: "Sample clip (invented)",
  durationMs: 60000,
  voiceId: VOICE_ID,
  speakingRate: RATE,
  speech: [
    { start: 5000, end: 9000 },
    { start: 22000, end: 30000 },
    { start: 44000, end: 52000 },
  ],
  readAloud: [],
  shots: [
    { id: "shot-1", start: 0, end: 20000, keyframeKeys: [] },
    { id: "shot-2", start: 20000, end: 40000, keyframeKeys: [] },
    { id: "shot-3", start: 40000, end: 60000, keyframeKeys: [] },
  ],
  cues: [
    draft("c1", "shot-1", "A ship rocks at anchor under a pale sky.", 1000, 2500),
    draft("c2", "shot-1", "A man in a long coat climbs the quay steps.", 9500, 3000),
    draft("c3", "shot-2", "He stops at a door and reads a folded letter.", 24000, 4000),
    draft("c4", "shot-2", "The door opens onto an empty hall.", 31000, 3000),
    {
      ...draft("c5", "shot-3", "Candles gutter as the wind rises.", 53000, 2500),
      measuredHash: measureHash("Candles burn steadily.", VOICE_ID, RATE),
    },
  ],
  config: DEFAULT_SCHEDULER_CONFIG,
};

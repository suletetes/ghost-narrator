import type { ReadAloud, Shot, SpeechSpan } from "../../core/src/index";
import type { ErrorCode } from "../../core/src/result";
import type { CueRecord } from "./cues";
import type { ProbeResult } from "./ffmpeg/probe";

/** A title-card block with its frame and any OCR error (REQ-TIT-002, REQ-TIT-012). */
export interface CardRecord {
  readAloud: ReadAloud;
  frameKey?: string;
  errorCode?: ErrorCode;
}

/** Everything a run produces. It is saved after each stage, so a stopped run keeps finished output. */
export interface Artifacts {
  probe: ProbeResult | null;
  shots: Shot[];
  cards: CardRecord[];
  speech: SpeechSpan[];
  /** Noise floor and minimum silence the speech map used (REQ-SPC-007). */
  speechMap: { noiseDb: number; minSilenceMs: number } | null;
  cues: CueRecord[];
  /** Title-card cue ids whose text changed or became unreadable on a retry, to retire in the Booth. */
  retiredCueIds: string[];
}

export function emptyArtifacts(): Artifacts {
  return {
    probe: null,
    shots: [],
    cards: [],
    speech: [],
    speechMap: null,
    cues: [],
    retiredCueIds: [],
  };
}

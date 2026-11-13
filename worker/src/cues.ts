import type { Cue, Millis } from "../../core/src/index";
import type { CriticFinding } from "./drafter/critic";

/**
 * A cue as the Worker stores it before measurement. Core's `Cue` requires `duration`, and a draft
 * has none until stage 7 measures it (REQ-DRF-005). `duration` is set only with the measured value.
 */
export type DraftCue = Omit<Cue, "duration"> & { duration?: Millis };

/** A cue with the critic findings from stage 6 (design 3.1, `Cue.criticFindings`). */
export type CueRecord = DraftCue & { criticFindings?: CriticFinding[] };

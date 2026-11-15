import { DEFAULT_SCHEDULER_CONFIG } from "@ghost-narrator/core";
import type { Cue, ReadAloud, SchedulerInput, Shot } from "@ghost-narrator/core";

/** The timeline fields the scheduler reads. */
export interface ScheduleParts {
  speech: ReadonlyArray<{ start: number; end: number }>;
  readAloud: ReadAloud[];
  shots: Shot[];
}

/**
 * The scheduler input for one project. The server and the studio build it with this one function,
 * so the same stored data gives the same schedule on both sides (REQ-STU-003). It imports only core,
 * so the browser can use it.
 */
export function scheduleInputFrom(
  durationMs: number,
  parts: ScheduleParts,
  cues: Cue[],
): SchedulerInput {
  return {
    durationMs,
    speech: parts.speech.map((s) => ({ start: s.start, end: s.end })),
    readAloud: parts.readAloud,
    shots: parts.shots,
    cues,
    config: DEFAULT_SCHEDULER_CONFIG,
  };
}

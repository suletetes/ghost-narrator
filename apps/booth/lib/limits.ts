/**
 * Values the Booth uses for polling, liveness and the schedule. Each one is an owner assumption
 * (A-39, planner decision for N-11). They are named here so the server and the browser share them.
 */

/** Download links expire after 300 seconds (REQ-SEC-006, A-16). Kept here so browser components can
 * import it without pulling server-only modules from lib/export.ts into the client bundle. */
export const DOWNLOAD_SECONDS = 300;

/** Browser polling interval for analysis progress (N-11, A-39). */
export const POLL_INTERVAL_MS = 2_000;

/** A run with no write for this long is ended and its running stage is marked E_RUN_TIMEOUT (N-11, A-39). */
export const RUN_LIVENESS_MS = 900_000;

/** Retry-after value sent with a 429 write-limit response (N-11, A-39). */
export const RETRY_AFTER_SECONDS = 60;

/** Schedule latency target and the largest cue count the scheduler runs for (REQ-STU-003, A-39). */
export const SCHEDULE_LATENCY_MS = 2_000;
export const SCHEDULE_MAX_CUES = 200;

/**
 * Most cues one voice or rate change re-measures in a single PATCH (review finding VR-01). The value
 * 50 is an orchestrator choice, not a measured limit. The owner must replace it after a timed run of
 * the PATCH on the deployed Lambda and the host's request time limit.
 */
export const REMEASURE_MAX_CUES = 50;

/**
 * Wall-clock budget for the paid re-measure loop in one PATCH (F10). A voice or rate change measures
 * up to REMEASURE_MAX_CUES cues one at a time; 50 slow calls can outlast the 300 s route limit. The
 * loop stops before this budget is spent, saves the calls it already paid for, and reports a partial
 * result so the caller can apply the same settings again to finish the rest. A subsequent pass skips
 * cues already measured for the target voice and rate, so no paid call is repeated.
 */
export const REMEASURE_WALL_CLOCK_BUDGET_MS = 240_000;

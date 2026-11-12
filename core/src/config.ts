/** Scheduler settings (REQ-SCH-003, REQ-SCH-005, REQ-SCH-009). All values are integer milliseconds. */
export interface SchedulerConfig {
  /** Clear time required before and after a cue inside a gap. */
  marginMs: number;
  /** How far a cue may start from its anchor, before or after. */
  toleranceMs: number;
  /** Longest single extended pause. */
  pauseMaxMs: number;
  /** Total extended pause time per project. */
  pauseBudgetMs: number;
}

export const DEFAULT_SCHEDULER_CONFIG: SchedulerConfig = {
  marginMs: 250,
  toleranceMs: 2000,
  pauseMaxMs: 8000,
  pauseBudgetMs: 60000,
};

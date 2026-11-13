import type { ErrorCode } from "../../core/src/result";

/** Stage order of the pipeline (ghost-narrator design 2.3). Review and export are separate screens. */
export const STAGE_NAMES = [
  "probe",
  "shots",
  "title-cards",
  "speech-map",
  "drafts",
  "critic",
  "measure",
  "schedule",
] as const;

export type StageName = (typeof STAGE_NAMES)[number];

export type StageState = "waiting" | "running" | "done" | "failed" | "cancelled";

/** One shot or card that failed inside a stage, with its error code (N-05). */
export interface FailedShot {
  shotId: string;
  errorCode: ErrorCode;
}

/** Per-stage record the Worker writes after each stage and each shot (design 3.1, 10.1). */
export interface StageRecord {
  projectId: string;
  stage: StageName;
  state: StageState;
  errorCode?: ErrorCode;
  failedShots: FailedShot[];
  startedAt?: string;
  endedAt?: string;
  /** Time of the last write by the Worker. A run older than 900 s is treated as ended. */
  updatedAt: string;
}

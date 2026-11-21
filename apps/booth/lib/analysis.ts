import { awsClientConfig } from "./aws";
import { e2eEnabled } from "./e2e";
import { getRepository } from "./repository";
import { randomUUID } from "node:crypto";
import { LambdaClient, InvokeCommand } from "@aws-sdk/client-lambda";
import type { Session } from "@ghost-narrator/core";
import { authorizeProject, err, ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { STAGE_NAMES } from "@ghost-narrator/worker/src/stages";
import type { RetryRequest, StageName, StageRecord } from "@ghost-narrator/worker";
import { claimGeneration } from "./gate";
import { RUN_LIVENESS_MS } from "./limits";
import type { BoothRepository, RunRecord } from "./repository/types";

/** Ids sent with a retry are bounded (N-08): at most 500 ids, each at most 64 characters. */
export const RETRY_IDS_MAX = 500;
export const RETRY_ID_MAX_CHARS = 64;

export interface AnalyzeInput {
  retry?: boolean | undefined;
  shotIds?: readonly string[] | undefined;
  cardIds?: readonly string[] | undefined;
}

/** What the Booth tells the browser about the run. */
export interface RunView {
  active: boolean;
  cancelRequested: boolean;
  startedAt: string | null;
  updatedAt: string | null;
}

/**
 * Starts the Worker run. The Booth does not run the pipeline itself. It asks the Worker to start,
 * and the Worker writes stage records while it works.
 */
export interface RunLauncher {
  /**
   * `attempt` is a new id for every run. The Worker stores it on each cue the run drafts, so a
   * redraft from a later run is told apart from the draft it replaces (worker/src/publish.ts).
   */
  start(input: {
    projectId: string;
    attempt: string;
    retry?: RetryRequest | undefined;
  }): Promise<Result<null>>;
  /** False when no worker is configured, so a run is refused before any slot is spent. */
  configured?: boolean;
}

export interface AnalysisDeps {
  repo: BoothRepository;
  launcher: RunLauncher;
  now: Date;
  /** Daily generation cap (A-15). Read from DAILY_GENERATION_CAP by the route. */
  cap: number;
  /** Whether the source video is stored. When absent the check is skipped (tests without storage). */
  sourceExists?: (key: string) => Promise<boolean>;
}

export function runView(run: RunRecord | null): RunView {
  if (!run) return { active: false, cancelRequested: false, startedAt: null, updatedAt: null };
  return {
    active: run.active,
    cancelRequested: run.cancelRequested,
    startedAt: run.startedAt,
    updatedAt: run.updatedAt,
  };
}

/** Every stage of the pipeline, in order, with a `waiting` record for any the Worker has not written. */
export function stageRecords(
  projectId: string,
  written: StageRecord[],
  nowIso: string,
): StageRecord[] {
  return STAGE_NAMES.map((name: StageName) => {
    const found = written.find((r) => r.stage === name);
    return (
      found ?? { projectId, stage: name, state: "waiting", failedShots: [], updatedAt: nowIso }
    );
  });
}

function allStagesDone(stages: StageRecord[]): boolean {
  return STAGE_NAMES.every((name) => stages.some((s) => s.stage === name && s.state === "done"));
}

/**
 * The retry the Worker receives (REQ-DRF-013). The Worker takes exactly one of `resume`, `cardIds` or
 * `shotIds`, so the Booth sends one. A list of ids wins over `retry: true`, which the spec allows
 * (`{ retry: true, shotIds }` redoes only the listed shots). Undefined means a full run. Both id
 * lists at once, or an empty list, are refused.
 */
export function retryRequestFor(input: AnalyzeInput): Result<RetryRequest | undefined> {
  if (input.shotIds !== undefined && input.cardIds !== undefined) {
    return err("E_VALIDATION", "A retry takes one of cardIds or shotIds.");
  }
  if (input.shotIds !== undefined) {
    if (input.shotIds.length === 0)
      return err("E_VALIDATION", "Choose at least one shot to retry.");
    return ok({ shotIds: [...input.shotIds] });
  }
  if (input.cardIds !== undefined) {
    if (input.cardIds.length === 0)
      return err("E_VALIDATION", "Choose at least one card to retry.");
    return ok({ cardIds: [...input.cardIds] });
  }
  if (input.retry === true) return ok({ resume: true });
  return ok(undefined);
}

function validIds(ids: readonly string[] | undefined): boolean {
  if (ids === undefined) return true;
  return (
    ids.length <= RETRY_IDS_MAX &&
    ids.every((id) => id.length > 0 && [...id].length <= RETRY_ID_MAX_CHARS)
  );
}

/** A stage state that ends a run: nothing after it runs in the same invocation. */
function endsRun(stage: StageRecord): boolean {
  return (
    stage.state === "failed" ||
    stage.state === "cancelled" ||
    (stage.stage === "schedule" && stage.state === "done")
  );
}

export type SettledRun =
  | { run: RunRecord | null; change: null }
  | {
      run: RunRecord;
      change: { reason: "finished" | "stale"; timedOut: StageRecord[] };
    };

/**
 * How the run stands now, without writing (so a GET never writes). A run is over when the Worker
 * wrote a stage that ends it after the run started (the Worker also ends the run itself, see
 * worker/src/lambda.ts), or when nothing was written for RUN_LIVENESS_MS (N-11). A stale run's
 * running stages are reported as failed with E_RUN_TIMEOUT.
 */
export function settledRun(run: RunRecord | null, stages: StageRecord[], now: Date): SettledRun {
  if (!run || !run.active) return { run, change: null };
  const nowIso = now.toISOString();
  const running = stages.filter((s) => s.state === "running");
  const finished =
    running.length === 0 && stages.some((s) => s.updatedAt >= run.startedAt && endsRun(s));
  if (finished) {
    return {
      run: { ...run, active: false, cancelRequested: false, updatedAt: nowIso },
      change: { reason: "finished", timedOut: [] },
    };
  }
  const newest = [run.updatedAt, ...stages.map((s) => s.updatedAt)].reduce((a, b) =>
    a > b ? a : b,
  );
  if (now.getTime() - Date.parse(newest) <= RUN_LIVENESS_MS) return { run, change: null };
  const timedOut = running.map((stage) => ({
    ...stage,
    state: "failed" as const,
    errorCode: "E_RUN_TIMEOUT" as const,
    endedAt: nowIso,
    updatedAt: nowIso,
  }));
  return {
    run: { ...run, active: false, updatedAt: nowIso },
    change: { reason: "stale", timedOut },
  };
}

/** How many times a conditional run or stage write is retried after a concurrent write (F15). */
const CONDITIONAL_ATTEMPTS = 3;

/**
 * Applies `settledRun` and stores the result with conditional writes. Write paths call this; the GET
 * route only reads. A stage the Worker finished, or a run it updated, between the read and the write
 * makes the condition fail, so the whole check is retried rather than overwriting newer state (F15).
 * Returns the run as it is after this check.
 */
export async function settleStaleRun(
  deps: Pick<AnalysisDeps, "repo" | "now">,
  projectId: string,
): Promise<RunRecord | null> {
  for (let attempt = 0; attempt < CONDITIONAL_ATTEMPTS; attempt++) {
    const run = await deps.repo.getRun(projectId);
    if (!run || !run.active) return run;
    const stages = await deps.repo.getStages(projectId);
    const settled = settledRun(run, stages, deps.now);
    if (settled.change === null) return settled.run;
    let applied = true;
    for (const stage of settled.change.timedOut) {
      const stored = stages.find((s) => s.stage === stage.stage);
      if (!stored || !(await deps.repo.putStageIfUnchanged(stage, stored))) {
        applied = false;
        break;
      }
    }
    if (!applied) continue;
    if (!(await deps.repo.putRunIfUnchanged(projectId, settled.run, run))) continue;
    return settled.run;
  }
  // Three concurrent changes are enough to stop settling for now. The next write will try again.
  return deps.repo.getRun(projectId);
}

/** Clear `active` on a run we claimed but could not start, without overwriting a concurrent write. */
async function deactivateClaimedRun(
  repo: BoothRepository,
  projectId: string,
  updatedAt: string,
): Promise<void> {
  for (let attempt = 0; attempt < CONDITIONAL_ATTEMPTS; attempt++) {
    const stored = await repo.getRun(projectId);
    if (!stored || !stored.active) return;
    const next: RunRecord = { ...stored, active: false, updatedAt };
    if (await repo.putRunIfUnchanged(projectId, next, stored)) return;
  }
}

/**
 * `POST analyze`. Refused for a visitor, for a second project owner, and while a run is active
 * (`E_STATE_ILLEGAL_TRANSITION`, nothing starts). A run, full or resumed, is refused when every
 * stage is done (N-06), when the worker is not configured, and when no source video is stored, so
 * no daily slot is spent on a run that cannot work. A retry resumes from the first stage that is
 * failed or cancelled. The daily cap is checked before the Worker is started (REQ-SEC-007). A new
 * run clears a cancel request (N-06).
 */
export async function startRun(
  deps: AnalysisDeps,
  session: Session,
  projectId: string,
  input: AnalyzeInput,
): Promise<Result<{ run: RunView }>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  if (!validIds(input.shotIds) || !validIds(input.cardIds)) {
    return err("E_VALIDATION", "Retry ids are out of bounds.");
  }

  const retry = retryRequestFor(input);
  if (!retry.ok) return retry;

  const current = await settleStaleRun(deps, projectId);
  if (current?.active) {
    return err("E_STATE_ILLEGAL_TRANSITION", "An analysis run is already active.");
  }
  const stages = await deps.repo.getStages(projectId);
  if (allStagesDone(stages) && (retry.value === undefined || retry.value.resume === true)) {
    return err(
      "E_STATE_ILLEGAL_TRANSITION",
      "Every stage is already done. Retry chosen shots or cards to redo them.",
    );
  }
  if (deps.launcher.configured === false) {
    return err("E_VISION_UNAVAILABLE", "The analysis worker is not configured on this server.");
  }
  if (deps.sourceExists && !(await deps.sourceExists(auth.value.videoKey))) {
    return err("E_VALIDATION", "Upload the video before you start the analysis.");
  }

  const nowIso = deps.now.toISOString();
  const attempt = randomUUID();
  const run: RunRecord = {
    active: true,
    cancelRequested: false,
    startedAt: nowIso,
    updatedAt: nowIso,
    attempt,
  };
  // The claim is atomic, so two starts that both read "no run" cannot both launch (REQ-STU-023).
  if (!(await deps.repo.claimRun(projectId, run))) {
    return err("E_STATE_ILLEGAL_TRANSITION", "An analysis run is already active.");
  }
  const gate = await claimGeneration({ repo: deps.repo, session, now: deps.now, cap: deps.cap });
  if (!gate.ok) {
    await deactivateClaimedRun(deps.repo, projectId, nowIso);
    return gate;
  }
  const launched = await deps.launcher.start({
    projectId,
    attempt,
    ...(retry.value !== undefined ? { retry: retry.value } : {}),
  });
  if (!launched.ok) {
    // The slot was claimed before the launch. A Worker that never started must not consume the
    // caller's daily budget (audit finding 4); return it to the same counters the gate took.
    await deps.repo.refundGenerationSlot(gate.value.day, gate.value.scopes);
    await deactivateClaimedRun(deps.repo, projectId, nowIso);
    return launched;
  }
  return ok({ run: runView(run) });
}

/** `POST analyze/cancel`. Sets the cancel request on the active run. The Worker checks it between shots. */
export async function cancelRun(
  deps: Pick<AnalysisDeps, "repo" | "now">,
  session: Session,
  projectId: string,
): Promise<Result<{ run: RunView }>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  const current = await settleStaleRun(deps, projectId);
  if (!current?.active) return err("E_STATE_ILLEGAL_TRANSITION", "No analysis run is active.");
  // Re-read and write conditionally: the Worker updates `updatedAt` as it works, and a plain put here
  // would erase that progress or revive a run it just ended (F15).
  for (let attempt = 0; attempt < CONDITIONAL_ATTEMPTS; attempt++) {
    const stored = await deps.repo.getRun(projectId);
    if (!stored?.active) break;
    const next: RunRecord = {
      ...stored,
      cancelRequested: true,
      updatedAt: deps.now.toISOString(),
    };
    if (await deps.repo.putRunIfUnchanged(projectId, next, stored)) {
      return ok({ run: runView(next) });
    }
  }
  return err("E_STATE_ILLEGAL_TRANSITION", "The analysis run changed while cancelling. Try again.");
}

/**
 * `GET analysis`. One record for each stage, in pipeline order (N-05 `failedShots` included), and
 * the run, so the browser polls only while a run is active. It writes nothing: a finished or stale
 * run is shown as ended and stored as ended by the next write.
 */
export async function readStages(
  deps: Pick<AnalysisDeps, "repo" | "now">,
  session: Session,
  projectId: string,
): Promise<Result<{ stages: StageRecord[]; run: RunView }>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "read");
  if (!auth.ok) return auth;
  const written = await deps.repo.getStages(projectId);
  const settled = settledRun(await deps.repo.getRun(projectId), written, deps.now);
  const shown =
    settled.change === null
      ? written
      : written.map((s) => settled.change.timedOut.find((t) => t.stage === s.stage) ?? s);
  return ok({
    stages: stageRecords(projectId, shown, deps.now.toISOString()),
    run: runView(settled.run),
  });
}
/** A launcher that reports the worker as not configured. It is used when WORKER_FUNCTION_NAME is unset. */
export function unconfiguredLauncher(): RunLauncher {
  return {
    configured: false,
    async start() {
      return err("E_VISION_UNAVAILABLE", "The analysis worker is not configured on this server.");
    },
  };
}

/** Starts the Worker Lambda asynchronously. The Worker runs for up to 900 seconds. */
export function lambdaLauncher(client: LambdaClient, functionName: string): RunLauncher {
  return {
    async start(input) {
      try {
        await client.send(
          new InvokeCommand({
            FunctionName: functionName,
            InvocationType: "Event",
            Payload: new TextEncoder().encode(JSON.stringify({ kind: "analysis", ...input })),
          }),
        );
        return ok(null);
      } catch {
        return err("E_VISION_UNAVAILABLE", "The analysis worker could not be started. Try again.");
      }
    },
  };
}

/**
 * Local launcher for Playwright. It reports a configured worker, stores a complete set of done
 * stages so the studio leaves the analysing state, and never invokes a Lambda.
 */
export function e2eLauncher(): RunLauncher {
  return {
    configured: true,
    async start(input) {
      const repo = getRepository();
      const at = new Date().toISOString();
      for (const name of STAGE_NAMES) {
        await repo.putStage({
          projectId: input.projectId,
          stage: name,
          state: "done",
          failedShots: [],
          updatedAt: at,
        });
      }
      return ok(null);
    },
  };
}

/** The launcher for this server: Lambda when `WORKER_FUNCTION_NAME` is set, otherwise unconfigured. */
export function launcherFromEnv(env: NodeJS.ProcessEnv = process.env): RunLauncher {
  if (e2eEnabled(env)) return e2eLauncher();
  const name = env.WORKER_FUNCTION_NAME?.trim();
  if (!name) return unconfiguredLauncher();
  return lambdaLauncher(new LambdaClient(awsClientConfig(env)), name);
}

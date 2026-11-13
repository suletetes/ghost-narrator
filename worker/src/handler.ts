import { stat } from "node:fs/promises";
import { join } from "node:path";
import type { Millis, Project, ReadAloud, Shot, SpeechSpan } from "../../core/src/index";
import type { Interval } from "../../core/src/intervals";
import { err, ok, type ErrorCode, type Result } from "../../core/src/result";
import { buildShots, keyframeTimeMs, mergeCuts } from "../../core/src/shots";
import { titleCardCandidates } from "./ffmpeg/black";
import type { MediaPort } from "./ffmpeg/media";
import type { ProbeResult } from "./ffmpeg/probe";
import { SILENCE_MIN_MS, SILENCE_NOISE_DB, speechSpansFromSilence } from "./ffmpeg/silence";
import type { ObjectStore } from "./store";
import { STAGE_NAMES, type StageName, type StageRecord } from "./stages";

/** Limits from the spec assumptions (A-10, A-37, A-04, A-32) and umbrella design 10.1. */
export const MAX_DURATION_MS = 180_000;
export const MAX_FILE_BYTES = 500 * 1024 * 1024;
export const MERGE_WINDOW_MS = 1000;
export const BLACK_MIN_MS = 1000;
export const STAGE_TIMEOUT_MS = 600_000;
export const INVOCATION_TIMEOUT_MS = 900_000;

export interface AnalysisConfig {
  maxDurationMs: Millis;
  maxFileBytes: number;
  mergeWindowMs: Millis;
  blackMinMs: Millis;
  /** Budget of one stage, a sum of its calls (umbrella 10.1). */
  stageTimeoutMs: Millis;
  /** Budget of one Worker invocation (Lambda limit). */
  invocationTimeoutMs: Millis;
}

export const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  maxDurationMs: MAX_DURATION_MS,
  maxFileBytes: MAX_FILE_BYTES,
  mergeWindowMs: MERGE_WINDOW_MS,
  blackMinMs: BLACK_MIN_MS,
  stageTimeoutMs: STAGE_TIMEOUT_MS,
  invocationTimeoutMs: INVOCATION_TIMEOUT_MS,
};

/** A title-card block with its frame and any OCR error (REQ-TIT-002, REQ-TIT-012). */
export interface CardRecord {
  readAloud: ReadAloud;
  frameKey?: string;
  errorCode?: ErrorCode;
}

/** Everything a run produces, saved after each stage so a stopped run keeps finished output. */
export interface Artifacts {
  probe: ProbeResult | null;
  shots: Shot[];
  cards: CardRecord[];
  speech: SpeechSpan[];
  /** Noise floor and minimum silence the speech map used (REQ-SPC-007). */
  speechMap: { noiseDb: number; minSilenceMs: number } | null;
}

export function emptyArtifacts(): Artifacts {
  return { probe: null, shots: [], cards: [], speech: [], speechMap: null };
}

/** Storage for projects, run records and artifacts. The DynamoDB adapter implements it in production. */
export interface AnalysisRepository {
  getProject(projectId: string): Promise<Project | null>;
  putProject(project: Project): Promise<void>;
  getArtifacts(projectId: string): Promise<Artifacts>;
  putArtifacts(projectId: string, artifacts: Artifacts): Promise<void>;
  putStage(record: StageRecord): Promise<void>;
  isCancelRequested(projectId: string): Promise<boolean>;
  clearCancelRequested(projectId: string): Promise<void>;
}

export interface AnalysisDeps {
  repo: AnalysisRepository;
  store: ObjectStore;
  media: MediaPort;
  /** Absolute local directory for this run's files. */
  workDir: string;
  now: () => Date;
  /** Monotonic milliseconds, used only for timeouts. */
  monotonicMs: () => number;
}

export type RunOutcome = "done" | "failed" | "cancelled";

export interface AnalysisResult {
  outcome: RunOutcome;
  stages: StageRecord[];
  artifacts: Artifacts;
}

/** A stage stopped with an error code. The code goes into the stage record. */
class StageError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "StageError";
  }
}

/** The user asked to cancel. The running stage is marked cancelled (REQ-STU-025). */
class CancelledError extends Error {
  constructor() {
    super("The analysis run was cancelled.");
    this.name = "CancelledError";
  }
}

/** Code written when a stage fails with an error that has no code of its own (N-07). */
const UNEXPECTED_CODE: Record<StageName, ErrorCode> = {
  probe: "E_FFMPEG",
  shots: "E_FFMPEG",
  "title-cards": "E_FFMPEG",
  "speech-map": "E_FFMPEG",
  drafts: "E_VISION_UNAVAILABLE",
  critic: "E_VISION_UNAVAILABLE",
  measure: "E_POLLY",
  schedule: "E_VALIDATION",
};

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new StageError(result.error.code, result.error.message);
  return result.value;
}

interface StageContext {
  record: StageRecord;
  /** Stops the stage when the run is cancelled or the stage budget ran out. Writes `updatedAt`. */
  checkpoint(): Promise<void>;
  /** Records one failed shot in the stage record (N-05). */
  failShot(shotId: string, errorCode: ErrorCode): void;
}

interface RunState {
  project: Project;
  artifacts: Artifacts;
  source: string;
}

/**
 * Runs analysis stages in order (design 2.3). Each stage writes its record before and after it runs.
 * A stage that fails stops the run, keeps the saved output and leaves the project state unchanged.
 * A stage that exceeds its budget, or the invocation budget, fails with `E_RUN_TIMEOUT`.
 */
export async function runAnalysis(
  deps: AnalysisDeps,
  config: AnalysisConfig,
  projectId: string,
): Promise<Result<AnalysisResult>> {
  const loaded = await deps.repo.getProject(projectId);
  if (!loaded) return err("E_NOT_FOUND", "Project not found.");

  // A cancel from an earlier run does not stop this one (N-06).
  await deps.repo.clearCancelRequested(projectId);

  const nowIso = () => deps.now().toISOString();
  const deadline = deps.monotonicMs() + config.invocationTimeoutMs;
  const records = new Map<StageName, StageRecord>();
  for (const stage of STAGE_NAMES) {
    const record: StageRecord = {
      projectId,
      stage,
      state: "waiting",
      failedShots: [],
      updatedAt: nowIso(),
    };
    records.set(stage, record);
    await deps.repo.putStage({ ...record, failedShots: [] });
  }

  const state: RunState = {
    project: loaded,
    artifacts: emptyArtifacts(),
    source: join(deps.workDir, "source.bin"),
  };

  async function executeStage(
    name: StageName,
    work: (ctx: StageContext) => Promise<void>,
  ): Promise<RunOutcome> {
    const record = records.get(name);
    if (!record) throw new Error(`Unknown stage ${name}.`);

    if (await deps.repo.isCancelRequested(projectId)) {
      record.state = "cancelled";
      record.updatedAt = nowIso();
      await deps.repo.putStage(snapshot(record));
      return "cancelled";
    }

    let stopped = false;
    const budget = Math.min(config.stageTimeoutMs, deadline - deps.monotonicMs());
    record.state = "running";
    record.startedAt = nowIso();
    record.updatedAt = record.startedAt;
    await deps.repo.putStage(snapshot(record));

    const ctx: StageContext = {
      record,
      async checkpoint() {
        if (stopped) throw new StageError("E_RUN_TIMEOUT", "The stage reached its time limit.");
        if (await deps.repo.isCancelRequested(projectId)) throw new CancelledError();
        record.updatedAt = nowIso();
        await deps.repo.putStage(snapshot(record));
      },
      failShot(shotId, errorCode) {
        record.failedShots.push({ shotId, errorCode });
      },
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => {
          stopped = true;
          reject(new StageError("E_RUN_TIMEOUT", "The stage reached its time limit."));
        },
        Math.max(budget, 0),
      );
    });

    let outcome: RunOutcome;
    try {
      await Promise.race([work(ctx), timeout]);
      record.state = "done";
      outcome = "done";
    } catch (error) {
      if (error instanceof CancelledError) {
        record.state = "cancelled";
        outcome = "cancelled";
      } else {
        record.state = "failed";
        record.errorCode = error instanceof StageError ? error.code : UNEXPECTED_CODE[name];
        outcome = "failed";
      }
    } finally {
      clearTimeout(timer);
      stopped = true;
      record.endedAt = nowIso();
      record.updatedAt = record.endedAt;
      await deps.repo.putStage(snapshot(record));
      await deps.repo.putArtifacts(projectId, state.artifacts);
    }
    return outcome;
  }

  async function probeStage(ctx: StageContext): Promise<void> {
    await ctx.checkpoint();
    await deps.store.download(state.project.videoKey, state.source);
    const { size } = await stat(state.source);
    if (size > config.maxFileBytes) {
      throw new StageError("E_INGEST_TOO_LARGE", "The file is larger than the configured limit.");
    }
    const probe = unwrap(await deps.media.probe(state.source));
    if (probe.durationMs > config.maxDurationMs) {
      throw new StageError("E_INGEST_TOO_LARGE", "The clip is longer than the configured limit.");
    }
    state.artifacts.probe = probe;
    state.project = {
      ...state.project,
      durationMs: probe.durationMs,
      frameRateNumerator: probe.frameRateNumerator,
      frameRateDenominator: probe.frameRateDenominator,
      frameRateVariable: probe.frameRateVariable,
    };
    await deps.repo.putProject(state.project);
  }

  async function shotsStage(ctx: StageContext): Promise<void> {
    const probe = requireProbe(state);
    await ctx.checkpoint();
    const cuts = unwrap(await deps.media.sceneCuts(state.source));
    const shots = buildShots(mergeCuts(cuts, config.mergeWindowMs), probe.durationMs);
    // Shots are saved before the keyframes, so a stopped stage keeps the shot list (REQ-STU-025).
    state.artifacts.shots = shots;
    for (const shot of shots) {
      await ctx.checkpoint();
      const outPath = join(deps.workDir, `${shot.id}.jpg`);
      const frame = await deps.media.frameAt(state.source, keyframeTimeMs(shot), outPath, "shots");
      if (!frame.ok) {
        ctx.failShot(shot.id, frame.error.code);
        continue;
      }
      const key = `keyframes/${projectId}/${shot.id}.jpg`;
      await deps.store.upload(key, outPath, "image/jpeg");
      shot.keyframeKeys = [key];
    }
  }

  async function cardsStage(ctx: StageContext): Promise<void> {
    const probe = requireProbe(state);
    await ctx.checkpoint();
    const black = unwrap(
      await deps.media.blackSpans(state.source, config.blackMinMs, probe.durationMs),
    );
    const luma = unwrap(await deps.media.lumaSamples(state.source));
    const candidates = titleCardCandidates(black, luma, config.blackMinMs);
    state.artifacts.cards = [];
    for (const [index, span] of candidates.entries()) {
      await ctx.checkpoint();
      const id = `card-${index + 1}`;
      const card: CardRecord = {
        readAloud: {
          id,
          text: "",
          start: span.start,
          end: span.end,
          flagged: false,
          textNotRead: true,
        },
      };
      state.artifacts.cards.push(card);
      const outPath = join(deps.workDir, `${id}.jpg`);
      const frame = await deps.media.frameAt(
        state.source,
        Math.floor((span.start + span.end) / 2),
        outPath,
        "title-cards",
      );
      if (!frame.ok) {
        card.errorCode = frame.error.code;
        continue;
      }
      const key = `frames/${projectId}/${id}.jpg`;
      await deps.store.upload(key, outPath, "image/jpeg");
      card.frameKey = key;
    }
  }

  async function speechStage(ctx: StageContext): Promise<void> {
    const probe = requireProbe(state);
    await ctx.checkpoint();
    // A clip with no audio stream has no speech, so no span blocks a description.
    if (probe.audioCodec === null) {
      state.artifacts.speech = [];
    } else {
      const silences: Interval[] = unwrap(
        await deps.media.silenceSpans(state.source, probe.durationMs),
      );
      state.artifacts.speech = speechSpansFromSilence(silences, probe.durationMs);
    }
    state.artifacts.speechMap = { noiseDb: SILENCE_NOISE_DB, minSilenceMs: SILENCE_MIN_MS };
  }

  const plan: Array<[StageName, (ctx: StageContext) => Promise<void>]> = [
    ["probe", probeStage],
    ["shots", shotsStage],
    ["title-cards", cardsStage],
    ["speech-map", speechStage],
  ];

  let outcome: RunOutcome = "done";
  for (const [name, work] of plan) {
    const stageOutcome = await executeStage(name, work);
    if (stageOutcome !== "done") {
      outcome = stageOutcome;
      break;
    }
  }

  // Project state moves to analyzed when stages 1 to 4 are done (design 5.1).
  if (outcome === "done" && state.project.state === "created") {
    await deps.repo.putProject({ ...state.project, state: "analyzed" });
  }

  return ok({
    outcome,
    stages: STAGE_NAMES.map((stage) => snapshot(requireRecord(records, stage))),
    artifacts: state.artifacts,
  });
}

function snapshot(record: StageRecord): StageRecord {
  return { ...record, failedShots: record.failedShots.map((f) => ({ ...f })) };
}

function requireRecord(records: Map<StageName, StageRecord>, stage: StageName): StageRecord {
  const record = records.get(stage);
  if (!record) throw new Error(`Missing record for ${stage}.`);
  return record;
}

function requireProbe(state: RunState): ProbeResult {
  if (!state.artifacts.probe) throw new Error("The probe stage has not produced a result.");
  return state.artifacts.probe;
}

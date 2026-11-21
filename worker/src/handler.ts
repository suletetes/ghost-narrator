import { createHash } from "node:crypto";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { DEFAULT_SCHEDULER_CONFIG } from "../../core/src/config";
import type { Cue, Millis, Project, Schedule, Shot } from "../../core/src/index";
import type { Interval } from "../../core/src/intervals";
import { err, ok, type ErrorCode, type Result } from "../../core/src/result";
import { schedule } from "../../core/src/scheduler";
import { buildShots, keyframeTimeMs, mergeCuts } from "../../core/src/shots";
import { emptyArtifacts, type Artifacts, type CardRecord } from "./artifacts";
import { imageHash, type DescriptionCache } from "./cache";
import type { CueRecord } from "./cues";
import { titleCardCandidates } from "./ffmpeg/black";
import type { MediaPort } from "./ffmpeg/media";
import type { ProbeResult } from "./ffmpeg/probe";
import { SILENCE_MIN_MS, SILENCE_NOISE_DB, speechSpansFromSilence } from "./ffmpeg/silence";
import {
  lengthFinding,
  reviewCue,
  shortenedCount,
  shortenedDraft,
  type CriticModel,
} from "./drafter/critic";
import type { DraftInput, VisionDrafter } from "./drafter/port";
import { buildDraftPrompt } from "./drafter/prompt";
import { RATE_DEFAULT, resolveVoiceId, type CueMeasurer } from "./measure/types";
import type { ObjectStore } from "./store";
import { STAGE_NAMES, type StageName, type StageRecord } from "./stages";
import { readCardText, validateRetryIds, type TitleOcrDeps } from "./titles";

/** Limits from the spec assumptions (A-10, A-37, A-04, A-32, A-06) and umbrella design 10.1. */
export const MAX_DURATION_MS = 180_000;
export const MAX_FILE_BYTES = 500 * 1024 * 1024;
export const MERGE_WINDOW_MS = 1000;
export const BLACK_MIN_MS = 1000;
export const STAGE_TIMEOUT_MS = 600_000;
export const INVOCATION_TIMEOUT_MS = 900_000;
/** Longest interval between in-stage artifact writes, so a hard kill loses bounded work (BUG-024). */
export const ARTIFACT_PERSIST_MS = 1_000;
/** Drafting stops after this many consecutive E_VISION_UNAVAILABLE results (A-06, REQ-DRF-018). */
export const CONSECUTIVE_UNAVAILABLE_LIMIT = 3;
/** Version of the draft prompt, recorded with each draft call. */
export const PROMPT_VERSION = "draft-v1";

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

/** The project fields the Worker sets. */
export type ProjectPatch = Partial<
  Pick<
    Project,
    "durationMs" | "frameRateNumerator" | "frameRateDenominator" | "frameRateVariable" | "state"
  >
>;

/** Storage for projects, run records and artifacts. The DynamoDB adapter implements it in production. */
export interface AnalysisRepository {
  getProject(projectId: string): Promise<Project | null>;
  /**
   * Writes the fields the Worker sets, and returns the project as stored. Other fields, which the
   * Booth may have edited during the run, are kept.
   */
  patchProject(projectId: string, patch: ProjectPatch): Promise<Project>;
  getArtifacts(projectId: string): Promise<Artifacts>;
  putArtifacts(projectId: string, artifacts: Artifacts): Promise<void>;
  getStages(projectId: string): Promise<StageRecord[]>;
  putStage(record: StageRecord): Promise<void>;
  isCancelRequested(projectId: string): Promise<boolean>;
  clearCancelRequested(projectId: string): Promise<void>;
}

export interface AnalysisDeps {
  repo: AnalysisRepository;
  store: ObjectStore;
  media: MediaPort;
  drafter: VisionDrafter & CriticModel;
  measurer: CueMeasurer;
  cache: DescriptionCache;
  /** Model id from BEDROCK_MODEL_ID. It is part of the description cache key. */
  modelId: string;
  /** Voice ids from POLLY_VOICE_IDS. The first one is used when the project has no voice. */
  voiceIds: readonly string[];
  /** Makes ids for cues. */
  newId: () => string;
  /** Absolute local directory for this run's files. */
  workDir: string;
  now: () => Date;
  /** Monotonic milliseconds, used only for timeouts. */
  monotonicMs: () => number;
}

/**
 * What a run does. Without it, the run starts at stage 1 and needs no earlier run to be unfinished.
 * `resume` continues from the first stage that is not done (REQ-DRF-013, design 10.1). `cardIds`
 * and `shotIds` redo only the listed cards or shots (N-08, REQ-DRF-013).
 */
export interface RetryRequest {
  resume?: boolean;
  cardIds?: readonly string[];
  shotIds?: readonly string[];
}

export type RunOutcome = "done" | "failed" | "cancelled";

export interface AnalysisResult {
  outcome: RunOutcome;
  /** One record for each stage, in design order. */
  stages: StageRecord[];
  artifacts: Artifacts;
  /** Result of the schedule stage, or null when it did not run. */
  schedule: Schedule | null;
  /**
   * Set when the analysis finished but publishing failed after bounded retries. The paid work is
   * kept; a later invocation can republish the stored artifacts without redoing it (audit finding 6).
   */
  publishError?: { code: ErrorCode; message: string };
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

/**
 * A stage that had targets but no success did no work, so it must not let the run advance the
 * project state (F19). The stage is failed with the most common recorded failure code; ties keep
 * the first code seen, which keeps the choice deterministic. Partial artifacts and every per-shot
 * failure stay on the record for the studio to show.
 */
function throwIfAllFailed(
  targetCount: number,
  successCount: number,
  failures: readonly { errorCode: ErrorCode }[],
): void {
  if (targetCount === 0 || successCount > 0 || failures.length === 0) return;
  // Count every failure first, then choose the most common code. Ordering the candidates by when
  // they were first seen makes the tie-break match the comment, whatever the item order (BUG-025).
  const counts = new Map<ErrorCode, number>();
  const firstSeen: ErrorCode[] = [];
  for (const { errorCode } of failures) {
    if (!counts.has(errorCode)) firstSeen.push(errorCode);
    counts.set(errorCode, (counts.get(errorCode) ?? 0) + 1);
  }
  let dominant: ErrorCode | undefined;
  for (const code of firstSeen) {
    if (dominant === undefined || (counts.get(code) ?? 0) > (counts.get(dominant) ?? 0)) {
      dominant = code;
    }
  }
  if (dominant !== undefined) {
    throw new StageError(dominant, "Every item in this stage failed.");
  }
}

/** Fixed label used in the cache-scope hash in place of random previous-cue ids (BUG-019). */
export const CACHE_CUE_ID = "cue";

/**
 * Cache scope of shot drafts. The prompt version and the model id are part of it (REQ-DRF-004), and
 * so is a hash of the prompt inputs. The prompt carries the cast, the previous cues and the
 * read-aloud blocks, so editing any of them gives a new scope and a stale description is never
 * reused (F18). Cue ids are random per run (BUG-019), so they are replaced by a fixed label before
 * hashing: a second run over the same clip reuses the cache even though the ids changed. A cache
 * miss stays an ordinary miss; the caller drafts again.
 */
export function draftCacheScope(modelId: string, input: DraftInput): string {
  const cacheInput: DraftInput = {
    ...input,
    previousCues: input.previousCues.map((cue) => ({ id: CACHE_CUE_ID, text: cue.text })),
  };
  const promptHash = createHash("sha256").update(buildDraftPrompt(cacheInput)).digest("hex");
  return `draft|${PROMPT_VERSION}|${modelId}|${promptHash}`;
}

function keyframeKey(projectId: string, shotId: string): string {
  return `keyframes/${projectId}/${shotId}.jpg`;
}

function frameKey(projectId: string, cardId: string): string {
  return `frames/${projectId}/${cardId}.jpg`;
}

interface StageContext {
  record: StageRecord;
  /** Aborted when the stage times out, is cancelled or fails, killing any in-flight ffmpeg call. */
  signal: AbortSignal;
  /** Stops the stage when the run is cancelled or the stage budget ran out. Writes `updatedAt`. */
  checkpoint(): Promise<void>;
  /** Records one failed shot in the stage record (N-05). */
  failShot(shotId: string, errorCode: ErrorCode): void;
}

type StageWork = (ctx: StageContext) => Promise<void>;

interface RunState {
  project: Project;
  artifacts: Artifacts;
  /** Local copy of the uploaded video, fetched once per invocation. */
  source: string;
  sourceReady: boolean;
  schedule: Schedule | null;
}

function snapshot(record: StageRecord): StageRecord {
  return { ...record, failedShots: record.failedShots.map((f) => ({ ...f })) };
}

/**
 * A detached copy of the artifacts. They are stored as JSON anyway, so a JSON round-trip makes a
 * snapshot that shares no nested object with the live one. Used when a stage stops before its work:
 * a late mutation from that orphaned work cannot change what is persisted or published (BUG-016).
 */
function copyArtifacts(artifacts: Artifacts): Artifacts {
  return JSON.parse(JSON.stringify(artifacts)) as Artifacts;
}

/** Freezes a value recursively, so a late write to a committed snapshot fails instead of leaking. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

function freshRecord(projectId: string, stage: StageName, now: string): StageRecord {
  return { projectId, stage, state: "waiting", failedShots: [], updatedAt: now };
}

function requireProbe(state: RunState): ProbeResult {
  if (!state.artifacts.probe) throw new Error("The probe stage has not produced a result.");
  return state.artifacts.probe;
}

/**
 * Runs the analysis pipeline (design 2.3 and 10.1). Each stage writes its record before and after
 * it runs, and each shot or card writes a checkpoint. A stage that fails stops the run, keeps the
 * saved output and leaves the project state where it was. A stage that exceeds its budget, or the
 * invocation budget, fails with `E_RUN_TIMEOUT`.
 *
 * Returns `E_NOT_FOUND` for an unknown project. Returns `E_STATE_ILLEGAL_TRANSITION` for a full run
 * when every stage is already done (N-06), and `E_VALIDATION` or `E_NOT_FOUND` for a bad retry.
 */
export async function runAnalysis(
  deps: AnalysisDeps,
  config: AnalysisConfig,
  projectId: string,
  retry?: RetryRequest,
): Promise<Result<AnalysisResult>> {
  const loaded = await deps.repo.getProject(projectId);
  if (!loaded) return err("E_NOT_FOUND", "Project not found.");

  const nowIso = () => deps.now().toISOString();
  const previous = await deps.repo.getStages(projectId);
  const previousOf = (stage: StageName) => previous.find((r) => r.stage === stage);
  const isDone = (stage: StageName) => previousOf(stage)?.state === "done";

  const modes = [
    retry?.resume === true,
    retry?.cardIds !== undefined,
    retry?.shotIds !== undefined,
  ];
  if (modes.filter(Boolean).length > 1) {
    return err("E_VALIDATION", "A retry takes one of resume, cardIds or shotIds.");
  }

  let plan: Array<[StageName, StageWork]>;
  let artifacts: Artifacts;

  if (retry === undefined) {
    if (STAGE_NAMES.every(isDone)) {
      return err(
        "E_STATE_ILLEGAL_TRANSITION",
        "Every stage is done. Retry a failed card or shot, or resume.",
      );
    }
    plan = fullPlan();
    artifacts = emptyArtifacts();
  } else if (retry.resume === true) {
    artifacts = await deps.repo.getArtifacts(projectId);
    const first = STAGE_NAMES.findIndex((stage) => !isDone(stage));
    if (first === -1) {
      return err("E_STATE_ILLEGAL_TRANSITION", "Every stage is done. Nothing to resume.");
    }
    // The probe stage always stores its result. A done probe with no stored result means the
    // artifact file is gone (it expires with the media, infra storage-stack.ts), so the run starts
    // again from the first stage instead of continuing from empty shots.
    const lost = isDone("probe") && artifacts.probe === null;
    plan = lost ? fullPlan() : fullPlan().slice(first);
    if (lost) artifacts = emptyArtifacts();
  } else if (retry.cardIds !== undefined) {
    const ids = validateRetryIds(retry.cardIds);
    if (!ids.ok) return ids;
    artifacts = await deps.repo.getArtifacts(projectId);
    const known = new Set(artifacts.cards.map((c) => c.readAloud.id));
    if (!ids.value.every((id) => known.has(id))) {
      return err("E_NOT_FOUND", "A card id does not exist in this project.");
    }
    // A card retry finds new text and replaces the card's cue. Measure it and run the scheduler in
    // the same invocation, otherwise the fresh cue has no duration and publishing drops it
    // (audit finding 1).
    plan = [
      ["title-cards", cardsRetryStage(new Set(ids.value))],
      ["measure", measureStage(null)],
      ["schedule", scheduleStage],
    ];
  } else {
    const ids = validateRetryIds(retry.shotIds ?? []);
    if (!ids.ok) return ids;
    artifacts = await deps.repo.getArtifacts(projectId);
    const known = new Set(artifacts.shots.map((s) => s.id));
    if (!ids.value.every((id) => known.has(id))) {
      return err("E_NOT_FOUND", "A shot id does not exist in this project.");
    }
    const only = new Set(ids.value);
    const missingKeyframe = artifacts.shots.some(
      (s) => only.has(s.id) && s.keyframeKeys.length === 0,
    );
    plan = [];
    if (missingKeyframe) plan.push(["shots", keyframeRetryStage(only)]);
    plan.push(
      ["drafts", draftStage(only)],
      ["critic", criticStage(only)],
      ["measure", measureStage(only)],
      ["schedule", scheduleStage],
    );
  }

  // Stage records start from the saved ones. Stages in the plan are reset to waiting first.
  const records = new Map<StageName, StageRecord>();
  for (const stage of STAGE_NAMES) {
    const saved = retry === undefined ? undefined : previousOf(stage);
    records.set(
      stage,
      saved
        ? { ...saved, failedShots: [...saved.failedShots] }
        : freshRecord(projectId, stage, nowIso()),
    );
  }
  for (const [name] of plan) {
    const reset = freshRecord(projectId, name, nowIso());
    records.set(name, reset);
    await deps.repo.putStage(snapshot(reset));
  }

  // A cancel from an earlier run does not stop this one (N-06).
  await deps.repo.clearCancelRequested(projectId);

  const deadline = deps.monotonicMs() + config.invocationTimeoutMs;
  const state: RunState = {
    project: loaded,
    artifacts,
    source: join(deps.workDir, "source.bin"),
    sourceReady: false,
    schedule: null,
  };
  const titles = (): TitleOcrDeps => ({
    projectId,
    reader: deps.drafter,
    cache: deps.cache,
    store: deps.store,
    modelId: deps.modelId,
  });

  async function ensureSource(): Promise<void> {
    if (state.sourceReady) return;
    await deps.store.download(state.project.videoKey, state.source);
    state.sourceReady = true;
  }

  async function executeStage(name: StageName, work: StageWork): Promise<RunOutcome> {
    const record = records.get(name);
    if (!record) throw new Error(`Unknown stage ${name}.`);

    if (await deps.repo.isCancelRequested(projectId)) {
      record.state = "cancelled";
      record.updatedAt = nowIso();
      await deps.repo.putStage(snapshot(record));
      return "cancelled";
    }

    let stopped = false;
    let lastArtifactPersist = deps.monotonicMs();
    const budget = Math.min(config.stageTimeoutMs, deadline - deps.monotonicMs());
    record.state = "running";
    record.startedAt = nowIso();
    record.updatedAt = record.startedAt;
    await deps.repo.putStage(snapshot(record));

    const controller = new AbortController();
    const ctx: StageContext = {
      record,
      signal: controller.signal,
      async checkpoint() {
        if (stopped) throw new StageError("E_RUN_TIMEOUT", "The stage reached its time limit.");
        if (await deps.repo.isCancelRequested(projectId)) throw new CancelledError();
        record.updatedAt = nowIso();
        await deps.repo.putStage(snapshot(record));
        // Persist the in-stage artifacts too, throttled. A hard Lambda kill mid-stage then loses at
        // most ARTIFACT_PERSIST_MS of work instead of everything this stage produced (BUG-024).
        const nowMs = deps.monotonicMs();
        if (nowMs - lastArtifactPersist >= ARTIFACT_PERSIST_MS) {
          await deps.repo.putArtifacts(projectId, state.artifacts);
          lastArtifactPersist = nowMs;
        }
      },
      failShot(shotId, errorCode) {
        // A shot is listed once per code, even when two of its cues fail the same way.
        if (record.failedShots.some((f) => f.shotId === shotId && f.errorCode === errorCode))
          return;
        record.failedShots.push({ shotId, errorCode });
      },
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => {
          stopped = true;
          // Kill an in-flight media process now; the work promise may never settle on its own.
          controller.abort();
          reject(new StageError("E_RUN_TIMEOUT", "The stage reached its time limit."));
        },
        Math.max(budget, 0),
      );
    });

    // Keep the work promise: the race can settle on timeout or cancel before the work does.
    const workPromise = work(ctx);
    let outcome: RunOutcome;
    let stageWorkWon = false;
    try {
      await Promise.race([workPromise, timeout]);
      stageWorkWon = true;
      record.state = "done";
      outcome = "done";
    } catch (error) {
      if (error instanceof CancelledError) {
        // A cancel detected at a checkpoint must also stop a process already started by this stage.
        controller.abort();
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
      if (!stageWorkWon) {
        controller.abort();
        // The budget or a cancel ended the stage while its work can still be running. Commit a
        // detached, frozen snapshot: anything the orphaned work mutates afterwards is either the
        // old object or fails on the frozen one, so it cannot leak into what gets published. Do not
        // await the work here: an in-flight call may never settle, yet the stage must still end.
        state.artifacts = deepFreeze(copyArtifacts(state.artifacts));
        void workPromise.catch(() => {});
      }
      record.endedAt = nowIso();
      record.updatedAt = record.endedAt;
      // Persist the artifacts first. A stage record that says "done" must never be visible while
      // its output is still missing (audit finding 5).
      await deps.repo.putArtifacts(projectId, state.artifacts);
      await deps.repo.putStage(snapshot(record));
    }
    return outcome;
  }

  function fullPlan(): Array<[StageName, StageWork]> {
    return [
      ["probe", probeStage],
      ["shots", shotsStage],
      ["title-cards", cardsStage],
      ["speech-map", speechStage],
      ["drafts", draftStage(null)],
      ["critic", criticStage(null)],
      ["measure", measureStage(null)],
      ["schedule", scheduleStage],
    ];
  }

  async function probeStage(ctx: StageContext): Promise<void> {
    await ctx.checkpoint();
    // Refuse an oversized source before it is downloaded into the Lambda scratch space (audit
    // finding 7). The size after download is checked too, for stores that cannot report it.
    const stored = deps.store.sizeOf ? await deps.store.sizeOf(state.project.videoKey) : null;
    if (stored !== null && stored > config.maxFileBytes) {
      throw new StageError("E_INGEST_TOO_LARGE", "The file is larger than the configured limit.");
    }
    await ensureSource();
    const { size } = await stat(state.source);
    if (size > config.maxFileBytes) {
      throw new StageError("E_INGEST_TOO_LARGE", "The file is larger than the configured limit.");
    }
    const probe = unwrap(await deps.media.probe(state.source, ctx.signal));
    if (probe.durationMs > config.maxDurationMs) {
      throw new StageError("E_INGEST_TOO_LARGE", "The clip is longer than the configured limit.");
    }
    state.artifacts.probe = probe;
    state.project = await deps.repo.patchProject(projectId, {
      durationMs: probe.durationMs,
      frameRateNumerator: probe.frameRateNumerator,
      frameRateDenominator: probe.frameRateDenominator,
      frameRateVariable: probe.frameRateVariable,
    });
  }

  async function extractKeyframes(ctx: StageContext, shots: Shot[]): Promise<void> {
    const failuresBefore = ctx.record.failedShots.length;
    let succeeded = 0;
    for (const shot of shots) {
      await ctx.checkpoint();
      const outPath = join(deps.workDir, `${shot.id}.jpg`);
      const frame = await deps.media.frameAt(
        state.source,
        keyframeTimeMs(shot),
        outPath,
        "shots",
        ctx.signal,
      );
      if (!frame.ok) {
        ctx.failShot(shot.id, frame.error.code);
        continue;
      }
      const key = keyframeKey(projectId, shot.id);
      await deps.store.upload(key, outPath, "image/jpeg");
      shot.keyframeKeys = [key];
      succeeded += 1;
    }
    throwIfAllFailed(shots.length, succeeded, ctx.record.failedShots.slice(failuresBefore));
  }

  async function shotsStage(ctx: StageContext): Promise<void> {
    const probe = requireProbe(state);
    await ctx.checkpoint();
    await ensureSource();
    const cuts = unwrap(await deps.media.sceneCuts(state.source, ctx.signal));
    const shots = buildShots(mergeCuts(cuts, config.mergeWindowMs), probe.durationMs);
    // Shots are saved before the keyframes, so a stopped stage keeps the shot list (REQ-STU-025).
    state.artifacts.shots = shots;
    await extractKeyframes(ctx, shots);
  }

  function keyframeRetryStage(only: Set<string>): StageWork {
    return async (ctx) => {
      await ctx.checkpoint();
      await ensureSource();
      const targets = state.artifacts.shots.filter(
        (s) => only.has(s.id) && s.keyframeKeys.length === 0,
      );
      await extractKeyframes(ctx, targets);
    };
  }

  async function cardsStage(ctx: StageContext): Promise<void> {
    const probe = requireProbe(state);
    await ctx.checkpoint();
    await ensureSource();
    const black = unwrap(
      await deps.media.blackSpans(state.source, config.blackMinMs, probe.durationMs, ctx.signal),
    );
    const luma = unwrap(await deps.media.lumaSamples(state.source, ctx.signal));
    const candidates = titleCardCandidates(black, luma, config.blackMinMs);
    state.artifacts.cards = [];
    for (const span of candidates) {
      await ctx.checkpoint();
      // The id comes from the span, not the position, so inserting or removing an unrelated card
      // cannot move an approval to a different time span (F20). syncCardCues matches by this id.
      const id = `card-${span.start}-${span.end}`;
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
        ctx.signal,
      );
      if (!frame.ok) {
        card.errorCode = frame.error.code;
        continue;
      }
      const key = frameKey(projectId, id);
      await deps.store.upload(key, outPath, "image/jpeg");
      card.frameKey = key;
    }
    // Each card is read once. A failed read does not stop the stage (REQ-TIT-012).
    const read: CardRecord[] = [];
    for (const card of state.artifacts.cards) {
      await ctx.checkpoint();
      read.push(await readCardText(titles(), card));
    }
    state.artifacts.cards = read;
    syncCardCues();
  }

  /**
   * Each card with read text gets one draft cue that reads it aloud as written (REQ-TIT-005). The cue
   * has the card id, so the scheduler places it at its read-aloud block (N-09). A person reviews it
   * like any draft. It is never sent to the drafter or the critic, so the text is not rewritten.
   * A card whose text changed on a retry gets a brand new cue id, shared with its read-aloud block.
   * BoothPublisher cannot delete or replace a title-card cue, so a changed text written under the old
   * id would be silently skipped (audit finding 1). The new id also drops the old text's approval
   * and measurement. A card that becomes unreadable loses its cue even when it was approved and
   * measured, so stale text is never read.
   */
  function syncCardCues(): void {
    for (const card of state.artifacts.cards) {
      const block = card.readAloud;
      const storedId = block.id;
      const index = state.artifacts.cues.findIndex((c) => c.id === storedId);
      if (block.textNotRead || block.text === "") {
        // Always remove the cue: an approved, measured cue holding old text must never be scheduled.
        if (index >= 0) {
          state.artifacts.cues.splice(index, 1);
          if (!state.artifacts.retiredCueIds.includes(storedId)) {
            state.artifacts.retiredCueIds.push(storedId);
          }
        }
        continue;
      }
      const existing = index >= 0 ? state.artifacts.cues[index] : undefined;
      if (existing !== undefined && existing.text === block.text) continue;
      const shot =
        state.artifacts.shots.find((s) => s.start <= block.start && block.start < s.end) ??
        state.artifacts.shots[0];
      if (shot === undefined) continue;
      // On a text change, reuse no id: publishing writes the new id instead of skipping an existing
      // one. The block must carry the same id, or the scheduler cannot place the cue at its card
      // (N-09 and core's schedule validation).
      const id = existing === undefined ? storedId : deps.newId();
      block.id = id;
      const cue: CueRecord = {
        id,
        shotId: shot.id,
        text: block.text,
        anchor: block.start,
        status: "draft",
        // OCR returns no confidence. 0.5 marks it as unknown, so the reviewer reads it closely.
        confidence: 0.5,
        source: "title-card",
      };
      // The fresh cue has no duration or measuredHash and is a draft: the old cue's approval and
      // measurement are invalidated with its text, so it cannot be scheduled before re-measuring.
      if (index >= 0) {
        if (!state.artifacts.retiredCueIds.includes(storedId)) {
          state.artifacts.retiredCueIds.push(storedId);
        }
        state.artifacts.cues[index] = cue;
      } else {
        state.artifacts.cues.push(cue);
      }
    }
  }

  /**
   * Extracts the frame of a card that has none, so a card whose frame failed can be read on retry
   * (REQ-TIT-012). The frame is taken at the midpoint of the card, as in the first pass.
   */
  async function ensureCardFrame(card: CardRecord, signal: AbortSignal): Promise<CardRecord> {
    if (card.frameKey !== undefined) return card;
    await ensureSource();
    const id = card.readAloud.id;
    const outPath = join(deps.workDir, `${id}.jpg`);
    const midpoint = Math.floor((card.readAloud.start + card.readAloud.end) / 2);
    const frame = await deps.media.frameAt(state.source, midpoint, outPath, "title-cards", signal);
    if (!frame.ok) return { ...card, errorCode: frame.error.code };
    const key = frameKey(projectId, id);
    await deps.store.upload(key, outPath, "image/jpeg");
    return { readAloud: card.readAloud, frameKey: key };
  }

  function cardsRetryStage(ids: Set<string>): StageWork {
    return async (ctx) => {
      await ctx.checkpoint();
      const next: CardRecord[] = [];
      for (const card of state.artifacts.cards) {
        if (!ids.has(card.readAloud.id)) {
          next.push(card);
          continue;
        }
        await ctx.checkpoint();
        next.push(await readCardText(titles(), await ensureCardFrame(card, ctx.signal)));
      }
      state.artifacts.cards = next;
      syncCardCues();
    };
  }

  async function speechStage(ctx: StageContext): Promise<void> {
    const probe = requireProbe(state);
    await ctx.checkpoint();
    // Fetch the source even when there is no audio stream. Other stages fetch it themselves today,
    // but a resumed run starting here must still leave the local source ready for later work
    // (BUG-028).
    await ensureSource();
    // A clip with no audio stream has no speech, so no span blocks a description.
    if (probe.audioCodec === null) {
      state.artifacts.speech = [];
    } else {
      await ensureSource();
      const silences: Interval[] = unwrap(
        await deps.media.silenceSpans(state.source, probe.durationMs, ctx.signal),
      );
      state.artifacts.speech = speechSpansFromSilence(silences, probe.durationMs);
    }
    state.artifacts.speechMap = { noiseDb: SILENCE_NOISE_DB, minSilenceMs: SILENCE_MIN_MS };
  }

  /**
   * Stage 5. One draft call per shot, with the previous cues and the read-aloud blocks. Three
   * E_VISION_UNAVAILABLE results in a row stop the stage (N-03). E_VISION_INVALID neither counts
   * nor resets the count. A shot with no keyframe is listed as failed.
   */
  function draftStage(only: Set<string> | null): StageWork {
    const pushDraft = (shot: Shot, text: string, confidence: number, hash: string | null) => {
      state.artifacts.cues.push({
        id: deps.newId(),
        shotId: shot.id,
        text,
        anchor: shot.start,
        status: "draft",
        confidence,
        source: "shot",
        provenance: {
          modelId: deps.modelId,
          promptVersion: PROMPT_VERSION,
          imageHashes: hash === null ? [] : [hash],
        },
      });
    };
    return async (ctx) => {
      const targets = state.artifacts.shots.filter((shot) =>
        only === null
          ? !state.artifacts.cues.some((c) => c.shotId === shot.id && c.source !== "title-card")
          : only.has(shot.id),
      );
      if (only !== null) {
        // A shot retry redraws the shot cues. Title-card cues belong to their card, so they stay.
        state.artifacts.cues = state.artifacts.cues.filter(
          (c) => c.source === "title-card" || !only.has(c.shotId),
        );
      }
      const failuresBefore = ctx.record.failedShots.length;
      let succeeded = 0;
      let unavailableInRow = 0;
      for (const [index, shot] of targets.entries()) {
        await ctx.checkpoint();
        const frame = shot.keyframeKeys[0];
        if (frame === undefined) {
          ctx.failShot(shot.id, "E_FFMPEG");
          continue;
        }
        // A keyframe with the same bytes and model reuses its earlier description (REQ-DRF-011).
        const bytes = await deps.store.getBytes(frame);
        const hash = bytes === null ? null : imageHash(bytes);
        // One input feeds both the cache scope and the model call, so the two cannot disagree.
        const input: DraftInput = {
          keyframes: [frame],
          // Card text reaches the drafter once, as a read-aloud block, not again as a previous cue.
          previousCues: state.artifacts.cues
            .filter((c) => c.source !== "title-card")
            .map((c) => ({ id: c.id, text: c.text })),
          cast: state.project.cast ?? [],
          readAloud: state.artifacts.cards.map((c) => c.readAloud),
          promptVersion: PROMPT_VERSION,
        };
        const scope = draftCacheScope(deps.modelId, input);
        const cached = hash === null ? null : await deps.cache.get(projectId, hash, scope);
        if (cached !== null && cached.confidence !== undefined) {
          unavailableInRow = 0;
          succeeded += 1;
          pushDraft(shot, cached.text, cached.confidence, hash);
          continue;
        }
        const drafted = await deps.drafter.draft(input);
        if (drafted.ok) {
          unavailableInRow = 0;
          succeeded += 1;
          if (hash !== null) {
            await deps.cache.put(projectId, hash, scope, {
              text: drafted.value.text,
              confidence: drafted.value.confidence,
            });
          }
          pushDraft(shot, drafted.value.text, drafted.value.confidence, hash);
          continue;
        }
        ctx.failShot(shot.id, drafted.error.code);
        if (drafted.error.code === "E_VISION_UNAVAILABLE") {
          unavailableInRow += 1;
          if (unavailableInRow >= CONSECUTIVE_UNAVAILABLE_LIMIT) {
            for (const rest of targets.slice(index + 1)) {
              ctx.failShot(rest.id, "E_VISION_UNAVAILABLE");
            }
            throw new StageError(
              "E_VISION_UNAVAILABLE",
              "Drafting stopped after three consecutive vision failures.",
            );
          }
        }
      }
      throwIfAllFailed(targets.length, succeeded, ctx.record.failedShots.slice(failuresBefore));
    };
  }

  /**
   * Stage 6. One critic pass per draft cue. The length and duplication checks run in code, and the
   * model adds its own findings. A shortened draft is made only for a cue over the word limit, and
   * at most two per cue (A-08). The cue status does not change (REQ-CRT-005).
   */
  function criticStage(only: Set<string> | null): StageWork {
    return async (ctx) => {
      // A cue with findings was reviewed in an earlier attempt. Reviewing it again would add a second
      // shortened draft, so a resumed run skips it.
      const targets = state.artifacts.cues.filter(
        (c) =>
          c.status === "draft" &&
          c.source !== "title-card" &&
          c.replacesCueId === undefined &&
          c.criticFindings === undefined &&
          (only === null || only.has(c.shotId)),
      );
      const failuresBefore = ctx.record.failedShots.length;
      let succeeded = 0;
      for (const cue of targets) {
        await ctx.checkpoint();
        const neighbors = state.artifacts.cues.filter((c) => c.id !== cue.id).map((c) => c.text);
        const review = await reviewCue(deps.drafter, cue.text, neighbors);
        if (!review.ok) {
          ctx.failShot(cue.shotId, review.error.code);
          continue;
        }
        succeeded += 1;
        cue.criticFindings = review.value.findings;
        if (lengthFinding(cue.text).result === "shorten" && review.value.shortened !== null) {
          const made = shortenedDraft(
            cue,
            review.value.shortened,
            shortenedCount(state.artifacts.cues, cue.id),
            deps.newId(),
          );
          if (made.ok) {
            // The shortened text is made from text alone, so it has no keyframe hash.
            made.value.provenance = {
              modelId: deps.modelId,
              promptVersion: PROMPT_VERSION,
              imageHashes: [],
            };
            state.artifacts.cues.push(made.value);
          }
        }
      }
      throwIfAllFailed(targets.length, succeeded, ctx.record.failedShots.slice(failuresBefore));
    };
  }

  /** Stage 7. Each draft cue is rendered and measured. The duration is set only after the audio is stored. */
  function measureStage(only: Set<string> | null): StageWork {
    return async (ctx) => {
      const voice = resolveVoiceId(state.project.voiceId, deps.voiceIds);
      if (!voice.ok) throw new StageError(voice.error.code, voice.error.message);
      const voiceId = voice.value;
      const rate = state.project.speakingRate ?? RATE_DEFAULT;
      const targets = state.artifacts.cues.filter(
        (c) =>
          c.status === "draft" &&
          c.measuredHash === undefined &&
          (only === null || only.has(c.shotId)),
      );
      const failuresBefore = ctx.record.failedShots.length;
      let succeeded = 0;
      for (const cue of targets) {
        await ctx.checkpoint();
        const measured = await deps.measurer.measureAndRender({
          projectId,
          cueId: cue.id,
          text: cue.text,
          voiceId,
          rate,
        });
        if (!measured.ok) {
          ctx.failShot(cue.shotId, measured.error.code);
          continue;
        }
        succeeded += 1;
        cue.duration = measured.value.durationMs;
        cue.measuredHash = measured.value.measuredHash;
      }
      throwIfAllFailed(targets.length, succeeded, ctx.record.failedShots.slice(failuresBefore));
    };
  }

  /**
   * Stage 8. The scheduler runs over approved and extended cues that have a measured duration. A
   * draft is never placed. The result is returned to the caller.
   */
  async function scheduleStage(ctx: StageContext): Promise<void> {
    const probe = requireProbe(state);
    await ctx.checkpoint();
    const placeable = state.artifacts.cues.filter(
      (c): c is CueRecord & { duration: Millis } =>
        (c.status === "approved" || c.status === "extended") && c.duration !== undefined,
    );
    const cues: Cue[] = placeable;
    const result = schedule({
      durationMs: probe.durationMs,
      speech: state.artifacts.speech,
      readAloud: state.artifacts.cards.map((c) => c.readAloud),
      shots: state.artifacts.shots,
      cues,
      config: DEFAULT_SCHEDULER_CONFIG,
    });
    if (!result.ok) throw new StageError(result.error.code, result.error.message);
    state.schedule = result.value;
  }

  let outcome: RunOutcome = "done";
  for (const [name, work] of plan) {
    const stageOutcome = await executeStage(name, work);
    if (stageOutcome !== "done") {
      outcome = stageOutcome;
      break;
    }
  }

  const planNames = new Set(plan.map(([name]) => name));
  if (outcome === "done") {
    // Project state moves on when stages 1 to 4 and then 5 to 7 are done (design 5.1).
    if (planNames.has("speech-map") && state.project.state === "created") {
      state.project = await deps.repo.patchProject(projectId, { state: "analyzed" });
    }
    if (planNames.has("measure") && state.project.state === "analyzed") {
      state.project = await deps.repo.patchProject(projectId, { state: "drafted" });
    }
  }

  return ok({
    outcome,
    stages: STAGE_NAMES.map((stage) =>
      snapshot(records.get(stage) ?? freshRecord(projectId, stage, nowIso())),
    ),
    artifacts: state.artifacts,
    schedule: state.schedule,
  });
}

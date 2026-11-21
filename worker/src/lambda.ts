import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { PollyClient } from "@aws-sdk/client-polly";
import { S3Client } from "@aws-sdk/client-s3";
import { err, ok, type Result } from "../../core/src/result";
import { objectDescriptionCache } from "./cache";
import { BedrockDrafter, converseClientFrom, modelIdFromEnv } from "./drafter/bedrock";
import { createFfmpegMedia } from "./ffmpeg/media";
import { ffprobeDurationArgs, parseMediaDurationMs } from "./ffmpeg/probe";
import { runFfmpeg } from "./ffmpeg/run";
import {
  DEFAULT_ANALYSIS_CONFIG,
  runAnalysis,
  type AnalysisDeps,
  type AnalysisResult,
  type RetryRequest,
  type RunOutcome,
} from "./handler";
import { mixApprovedCues, type MixPlan, type MixPlanCue } from "./mix";
import { PollyMeasurer, synthesizeClientFrom } from "./measure/polly";
import { parsePollyVoiceIds, RATE_MAX, RATE_MIN, type MeasureInput } from "./measure/types";
import { publishArtifactsResult, type BoothPublisher } from "./publish";
import { DynamoAnalysisRepository, DynamoBoothPublisher } from "./repository";
import { shortenCue, type ShortenEvent } from "./shorten";
import { STAGE_NAMES } from "./stages";
import { createS3ObjectStore, type ObjectStore } from "./store";

/**
 * Lambda entry point for the Worker image (T-025). The Booth invokes it asynchronously with
 * `{ kind: "analysis", projectId, retry? }` (apps/booth/lib/analysis.ts). It invokes it
 * synchronously with `{ kind: "mix", projectId, cues }` (apps/booth/lib/export.ts) and
 * `{ kind: "shorten", projectId, cueId }` (apps/booth/lib/shorten.ts) and
 * `{ kind: "measure", projectId, cueId, text, voiceId, rate }` (apps/booth/lib/cue-measure.ts), which
 * renders and measures one cue with Polly and stores its audio. Configuration comes from
 * the environment: S3_BUCKET and DDB_TABLE (set by the worker stack), BEDROCK_MODEL_ID and
 * POLLY_VOICE_IDS (set by the owner at deploy time). Only names are logged, never values.
 */

const PROJECT_ID_PATTERN = /^[0-9a-f]{32}$/;

/**
 * Local scratch space for one invocation. The suffix is always a fresh UUID: two analysis runs of
 * the same project must never share a folder, or a stale file from one run can be read by the other
 * (audit finding 2). Service events already use the same shape.
 */
export function scratchDir(kind: string): string {
  return join(tmpdir(), "ghost-narrator", `${kind}-${randomUUID()}`);
}

export interface AnalysisEvent {
  kind: "analysis";
  projectId: string;
  retry?: RetryRequest;
  /** The Booth's id for this run, stored on each cue it drafts (see `BoothCue`). */
  attempt?: string;
}

const ATTEMPT_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

/** Checks the event the Booth sends. Anything else is refused before any AWS call. */
export function parseAnalysisEvent(event: unknown): Result<AnalysisEvent> {
  if (typeof event !== "object" || event === null) {
    return err("E_VALIDATION", "The event is not an object.");
  }
  const body = event as Record<string, unknown>;
  if (body.kind !== "analysis") return err("E_VALIDATION", "The event kind is not analysis.");
  if (typeof body.projectId !== "string" || !PROJECT_ID_PATTERN.test(body.projectId)) {
    return err("E_VALIDATION", "The project id is not valid.");
  }
  if (body.attempt !== undefined) {
    if (typeof body.attempt !== "string" || !ATTEMPT_PATTERN.test(body.attempt)) {
      return err("E_VALIDATION", "attempt must be 1 to 64 letters, digits or hyphens.");
    }
  }
  const attempt = typeof body.attempt === "string" ? { attempt: body.attempt } : {};
  if (body.retry === undefined) {
    return ok({ kind: "analysis", projectId: body.projectId, ...attempt });
  }
  if (typeof body.retry !== "object" || body.retry === null) {
    return err("E_VALIDATION", "The retry request is not an object.");
  }
  const retry = body.retry as Record<string, unknown>;
  const retryOut: RetryRequest = {};
  if (retry.resume !== undefined) {
    if (typeof retry.resume !== "boolean") return err("E_VALIDATION", "resume must be a boolean.");
    retryOut.resume = retry.resume;
  }
  for (const field of ["cardIds", "shotIds"] as const) {
    const ids = retry[field];
    if (ids === undefined) continue;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
      return err("E_VALIDATION", `${field} must be a list of strings.`);
    }
    retryOut[field] = ids;
  }
  return ok({ kind: "analysis", projectId: body.projectId, retry: retryOut, ...attempt });
}

/** Most approved cues one mix can include. A project has at most 500 cues (booth limits). */
export const MIX_MAX_CUES = 500;

const CUE_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

/**
 * Escapes a validated id before it is interpolated into a `RegExp`. BUG-032: the construction below
 * is only safe because projectId and cueId are restricted to alphanumeric/hyphen ids; escaping makes
 * that invariant explicit and keeps it safe if either pattern is ever widened.
 */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Most characters one cue text can have. It matches the drafter schema and the Booth edit schema. */
export const MEASURE_TEXT_MAX = 500;

export type ServiceEvent =
  | { kind: "mix"; plan: MixPlan }
  | { kind: "shorten"; shorten: ShortenEvent }
  | { kind: "measure"; input: MeasureInput };

/**
 * Checks the synchronous events the Booth sends: `mix` (the audio mix, REQ-EXP-006), `shorten`
 * (a shorter draft for an unplaced cue, REQ-CRT-003) and `measure` (one cue rendered and measured,
 * REQ-SCH-001). Every field is checked here, at the boundary, before any AWS call. A cue audio key
 * must have the exact form the measurer writes. The rate range is checked here too (BUG-029); the
 * voice list and the range are checked again by the measurer before it calls Polly.
 */
export function parseServiceEvent(event: unknown): Result<ServiceEvent> {
  if (typeof event !== "object" || event === null) {
    return err("E_VALIDATION", "The event is not an object.");
  }
  const body = event as Record<string, unknown>;
  if (typeof body.projectId !== "string" || !PROJECT_ID_PATTERN.test(body.projectId)) {
    return err("E_VALIDATION", "The project id is not valid.");
  }
  const projectId = body.projectId;

  if (body.kind === "shorten") {
    if (typeof body.cueId !== "string" || !CUE_ID_PATTERN.test(body.cueId)) {
      return err("E_VALIDATION", "The cue id is not valid.");
    }
    return ok({ kind: "shorten", shorten: { kind: "shorten", projectId, cueId: body.cueId } });
  }

  if (body.kind === "mix") {
    if (!Array.isArray(body.cues) || body.cues.length === 0 || body.cues.length > MIX_MAX_CUES) {
      return err("E_VALIDATION", `The mix needs from 1 to ${MIX_MAX_CUES} cues.`);
    }
    const cues: MixPlanCue[] = [];
    for (const raw of body.cues) {
      if (typeof raw !== "object" || raw === null) {
        return err("E_VALIDATION", "A cue in the mix is not an object.");
      }
      const cue = raw as Record<string, unknown>;
      if (typeof cue.cueId !== "string" || !CUE_ID_PATTERN.test(cue.cueId)) {
        return err("E_VALIDATION", "A cue id in the mix is not valid.");
      }
      const { startMs, endMs } = cue;
      if (
        !Number.isInteger(startMs) ||
        !Number.isInteger(endMs) ||
        (startMs as number) < 0 ||
        (endMs as number) <= (startMs as number)
      ) {
        return err(
          "E_VALIDATION",
          "A cue window needs whole millisecond start and end, with end after start.",
        );
      }
      const audioKeyPattern = new RegExp(
        `^audio/${escapeRegExp(projectId)}/${escapeRegExp(cue.cueId)}/[0-9a-f]{64}\\.mp3$`,
      );
      if (typeof cue.audioKey !== "string" || !audioKeyPattern.test(cue.audioKey)) {
        return err("E_VALIDATION", "A cue audio key in the mix is not valid.");
      }
      cues.push({
        cueId: cue.cueId,
        startMs: startMs as number,
        endMs: endMs as number,
        audioKey: cue.audioKey,
      });
    }
    // Reject overlapping windows at the boundary too, before any AWS call. The mix would otherwise
    // duck the original twice and speak two descriptions at once (BUG-018).
    const ordered = [...cues].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
    for (let i = 1; i < ordered.length; i++) {
      const previous = ordered[i - 1] as MixPlanCue;
      const current = ordered[i] as MixPlanCue;
      if (current.startMs < previous.endMs) {
        return err("E_VALIDATION", "Cue windows must not overlap.");
      }
    }
    return ok({ kind: "mix", plan: { projectId, cues } });
  }

  if (body.kind === "measure") {
    if (typeof body.cueId !== "string" || !CUE_ID_PATTERN.test(body.cueId)) {
      return err("E_VALIDATION", "The cue id is not valid.");
    }
    if (
      typeof body.text !== "string" ||
      body.text.length === 0 ||
      body.text.length > MEASURE_TEXT_MAX
    ) {
      return err("E_VALIDATION", `The cue text must be from 1 to ${MEASURE_TEXT_MAX} characters.`);
    }
    if (typeof body.voiceId !== "string" || body.voiceId.trim() === "") {
      return err("E_VALIDATION", "The voice id is not valid.");
    }
    if (
      typeof body.rate !== "number" ||
      !Number.isFinite(body.rate) ||
      body.rate < RATE_MIN ||
      body.rate > RATE_MAX
    ) {
      // Match the measurer's range at the boundary, so a rejected rate never reaches Polly even if
      // the measurer is swapped for one that does not validate (BUG-029).
      return err(
        "E_VALIDATION",
        `The speaking rate must be a number from ${RATE_MIN} to ${RATE_MAX}.`,
      );
    }
    return ok({
      kind: "measure",
      input: {
        projectId,
        cueId: body.cueId,
        text: body.text,
        voiceId: body.voiceId,
        rate: body.rate,
      },
    });
  }

  return err("E_VALIDATION", "The event kind is not mix, shorten or measure.");
}

export interface WorkerSettings {
  bucket: string;
  table: string;
  modelId: string;
  voiceIds: string[];
}

/** Reads the worker settings from the environment. Returns a message that names the missing variable. */
export function workerSettingsFrom(
  env: Record<string, string | undefined>,
): Result<WorkerSettings> {
  const bucket = env.S3_BUCKET?.trim();
  if (!bucket) return err("E_VALIDATION", "S3_BUCKET is not set.");
  const table = env.DDB_TABLE?.trim();
  if (!table) return err("E_VALIDATION", "DDB_TABLE is not set.");
  const model = modelIdFromEnv(env);
  if (!model.ok) return err("E_VALIDATION", "BEDROCK_MODEL_ID is not set.");
  const voiceIds = parsePollyVoiceIds(env.POLLY_VOICE_IDS);
  if (!voiceIds.ok) return voiceIds;
  return ok({ bucket, table, modelId: model.value, voiceIds: voiceIds.value });
}

export interface WorkerClients {
  s3: S3Client;
  dynamo: DynamoDBClient;
  bedrock: BedrockRuntimeClient;
  polly: PollyClient;
}

/** Runs ffprobe on the rendered audio bytes and returns its duration in milliseconds. */
export async function audioDurationMs(audio: Uint8Array, workDir: string): Promise<Result<number>> {
  const path = join(workDir, `audio-${randomUUID()}.mp3`);
  try {
    await writeFile(path, audio);
  } catch {
    return err("E_INTERNAL", "The rendered audio could not be written to scratch space.");
  }
  try {
    const out = await runFfmpeg({
      binary: "ffprobe",
      args: ffprobeDurationArgs(path),
      stage: "measure",
    });
    // Keep ffprobe's own code (E_FFMPEG) and the parser's (E_INGEST_UNSUPPORTED); neither is a
    // Polly failure (audit finding 8).
    if (!out.ok) return out;
    return parseMediaDurationMs(out.value.stdout);
  } finally {
    await rm(path, { force: true }).catch(() => {});
  }
}

/** The Bedrock drafter and critic, reading the images from the bucket. */
function drafterFrom(
  settings: WorkerSettings,
  clients: WorkerClients,
  store: ObjectStore,
): BedrockDrafter {
  return new BedrockDrafter({
    modelId: settings.modelId,
    client: converseClientFrom(clients.bedrock),
    loadImage: async (key) => {
      const bytes = await store.getBytes(key);
      if (bytes === null) throw new Error("The image object is missing.");
      return bytes;
    },
  });
}

/** The Polly measurer. It stores each rendered cue and measures it with ffprobe in `workDir`. */
function measurerFrom(
  settings: WorkerSettings,
  clients: WorkerClients,
  store: ObjectStore,
  workDir: string,
): PollyMeasurer {
  return new PollyMeasurer({
    client: synthesizeClientFrom(clients.polly),
    store,
    voiceIds: settings.voiceIds,
    durationOf: (audio) => audioDurationMs(audio, workDir),
  });
}

/** Builds the pipeline adapters from settings and AWS clients. `workDir` is local scratch space. */
export function analysisDepsFrom(
  settings: WorkerSettings,
  clients: WorkerClients,
  workDir: string,
): AnalysisDeps {
  const store: ObjectStore = createS3ObjectStore(clients.s3, settings.bucket);
  const drafter = drafterFrom(settings, clients, store);
  const measurer = measurerFrom(settings, clients, store, workDir);
  return {
    repo: new DynamoAnalysisRepository(clients.dynamo, settings.table, store),
    store,
    media: createFfmpegMedia(),
    drafter,
    measurer,
    cache: objectDescriptionCache(store),
    modelId: settings.modelId,
    voiceIds: settings.voiceIds,
    newId: () => randomUUID(),
    workDir,
    now: () => new Date(),
    monotonicMs: () => performance.now(),
  };
}

/**
 * Runs one analysis event with the given adapters, then publishes the output the studio reads.
 * Publishing runs after a failed or cancelled run too, so the cues and timeline it finished are
 * kept. A publish failure is a coded Result, never an unhandled Lambda error (audit finding 6).
 * When every stage is already done, a repeated event only republishes the stored artifacts, so a
 * retry never redoes the paid Bedrock and Polly work.
 */
export async function runAnalysisEvent(
  deps: AnalysisDeps,
  event: unknown,
  publisher: BoothPublisher,
): Promise<Result<AnalysisResult>> {
  const parsed = parseAnalysisEvent(event);
  if (!parsed.ok) return parsed;
  const projectId = parsed.value.projectId;
  const result = await runAnalysis(deps, DEFAULT_ANALYSIS_CONFIG, projectId, parsed.value.retry);
  if (!result.ok) {
    if (result.error.code === "E_STATE_ILLEGAL_TRANSITION") {
      const [stages, artifacts] = await Promise.all([
        deps.repo.getStages(projectId),
        deps.repo.getArtifacts(projectId),
      ]);
      const hasOutput =
        artifacts.cues.length > 0 ||
        artifacts.shots.length > 0 ||
        artifacts.speech.length > 0 ||
        artifacts.cards.length > 0;
      if (
        stages.length === STAGE_NAMES.length &&
        stages.every((s) => s.state === "done") &&
        hasOutput
      ) {
        const republished = await publishArtifactsResult(
          publisher,
          projectId,
          artifacts,
          deps.newId,
          parsed.value.attempt,
        );
        if (!republished.ok) return republished;
        console.info(
          `republished ${republished.value.cuesWritten} cue(s) from the stored analysis output`,
        );
        return ok({ outcome: "done", stages, artifacts, schedule: null });
      }
    }
    return result;
  }
  const published = await publishArtifactsResult(
    publisher,
    projectId,
    result.value.artifacts,
    deps.newId,
    parsed.value.attempt,
  );
  if (!published.ok) {
    console.error(`analysis output not published: ${published.error.code}`);
    return ok({ ...result.value, publishError: published.error });
  }
  console.info(
    `published ${published.value.cuesWritten} cue(s), timeline ${published.value.timelineWritten ? "written" : "not written"}`,
  );
  return result;
}

export interface HandlerResult {
  outcome: RunOutcome | "rejected";
  code?: string;
}

/** Reply to a synchronous event (`mix`, `shorten`). It carries a code and a message, never a value from the environment. */
export type ServiceResult =
  { ok: true; value: unknown } | { ok: false; error: { code: string; message: string } };

async function runServiceEvent(
  event: ServiceEvent,
  settings: WorkerSettings,
  clients: WorkerClients,
  workDir: string,
): Promise<Result<unknown>> {
  const store: ObjectStore = createS3ObjectStore(clients.s3, settings.bucket);
  const repo = new DynamoAnalysisRepository(clients.dynamo, settings.table, store);
  if (event.kind === "mix") {
    return mixApprovedCues({ getProject: (id) => repo.getProject(id), store, workDir }, event.plan);
  }
  if (event.kind === "measure") {
    return measurerFrom(settings, clients, store, workDir).measureAndRender(event.input);
  }
  const cues = new DynamoBoothPublisher(clients.dynamo, settings.table);
  return shortenCue(
    {
      getProject: (id) => repo.getProject(id),
      listCues: (id) => cues.listCues(id),
      putCue: (id, cue) => cues.putCue(id, cue),
      reserveShorten: (id, cueId, max) => cues.reserveShorten(id, cueId, max),
      releaseShorten: (id, cueId, slot) => cues.releaseShorten(id, cueId, slot),
      putFlag: (id, flag) => cues.putFlag(id, flag),
      drafter: drafterFrom(settings, clients, store),
      measurer: measurerFrom(settings, clients, store, workDir),
      voiceIds: settings.voiceIds,
      newId: () => randomUUID(),
    },
    event.shorten,
  );
}

/** Runs one synchronous event. A bad event is refused before any AWS call. */
async function serviceHandler(event: unknown): Promise<ServiceResult> {
  const parsed = parseServiceEvent(event);
  if (!parsed.ok) {
    console.error(`service event rejected: ${parsed.error.code}`);
    return { ok: false, error: { code: parsed.error.code, message: parsed.error.message } };
  }
  const settings = workerSettingsFrom(process.env);
  if (!settings.ok) throw new Error(settings.error.message);

  const kind = parsed.value.kind;
  const workDir = scratchDir(kind);
  await mkdir(workDir, { recursive: true });
  try {
    const clients = clientsFor(process.env.AWS_REGION);
    const result = await runServiceEvent(parsed.value, settings.value, clients, workDir);
    if (!result.ok) {
      console.error(`${kind} failed: ${result.error.code}`);
      return { ok: false, error: { code: result.error.code, message: result.error.message } };
    }
    console.info(`${kind} done`);
    return { ok: true, value: result.value };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

/** Ends the run and logs a failure by name only. A failed end leaves the Booth stale check as the fallback. */
export async function endRunQuietly(
  runs: Pick<DynamoAnalysisRepository, "endRun">,
  projectId: string,
  attempt: string | undefined,
): Promise<void> {
  try {
    await runs.endRun(projectId, attempt, new Date().toISOString());
  } catch (error) {
    console.error(`run end failed: ${error instanceof Error ? error.name : "unknown"}`);
  }
}

let sharedClients: WorkerClients | undefined;

function clientsFor(region: string | undefined): WorkerClients {
  if (sharedClients === undefined) {
    const config = region ? { region } : {};
    sharedClients = {
      s3: new S3Client(config),
      dynamo: new DynamoDBClient(config),
      bedrock: new BedrockRuntimeClient(config),
      polly: new PollyClient(config),
    };
  }
  return sharedClients;
}

/**
 * The Lambda handler. For `analysis` the Booth invokes it asynchronously, so the return value is not
 * read. A run that fails returns its outcome. A bad event returns `rejected` and makes no AWS call.
 * For `mix` and `shorten` the Booth waits for the reply, which is `{ ok, value | error }`.
 * A missing setting throws, so Lambda reports the invocation as failed.
 */
export async function handler(event: unknown): Promise<HandlerResult | ServiceResult> {
  const kind =
    typeof event === "object" && event !== null ? (event as { kind?: unknown }).kind : undefined;
  if (kind === "mix" || kind === "shorten" || kind === "measure") return serviceHandler(event);
  const parsed = parseAnalysisEvent(event);
  if (!parsed.ok) {
    console.error(`analysis event rejected: ${parsed.error.code}`);
    return { outcome: "rejected", code: parsed.error.code };
  }
  const settings = workerSettingsFrom(process.env);
  if (!settings.ok) throw new Error(settings.error.message);

  const workDir = scratchDir("analysis");
  await mkdir(workDir, { recursive: true });
  try {
    const clients = clientsFor(process.env.AWS_REGION);
    const deps = analysisDepsFrom(settings.value, clients, workDir);
    const publisher = new DynamoBoothPublisher(clients.dynamo, settings.value.table);
    const runs = new DynamoAnalysisRepository(clients.dynamo, settings.value.table, deps.store);
    try {
      const result = await runAnalysisEvent(deps, parsed.value, publisher);
      if (!result.ok) {
        console.error(`analysis not started: ${result.error.code}`);
        return { outcome: "rejected", code: result.error.code };
      }
      console.info(`analysis ${result.value.outcome}`);
      if (result.value.publishError) {
        // The analysis is paid for and already stored. Report the publish code instead of throwing,
        // which would make Lambda retry the whole analysis (audit finding 6).
        console.error(`analysis output not published: ${result.value.publishError.code}`);
        return { outcome: result.value.outcome, code: result.value.publishError.code };
      }
      return { outcome: result.value.outcome };
    } finally {
      // Every outcome ends the run, so the Booth does not wait 900 s for the stale check.
      await endRunQuietly(runs, parsed.value.projectId, parsed.value.attempt);
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

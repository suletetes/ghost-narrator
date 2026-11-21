import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { PollyClient } from "@aws-sdk/client-polly";
import type { Project } from "../../core/src/index";
import { err, ok, type Result } from "../../core/src/result";
import type { Artifacts } from "./artifacts";
import { emptyArtifacts } from "./artifacts";
import { objectDescriptionCache } from "./cache";
import { BedrockDrafter, converseClientFrom, modelIdFromEnv } from "./drafter/bedrock";
import type { CriticModel } from "./drafter/critic";
import { FakeDrafter } from "./drafter/fake";
import type { VisionDrafter } from "./drafter/port";
import { binaryAvailable } from "./ffmpeg/run";
import { createFfmpegMedia, type MediaPort } from "./ffmpeg/media";
import type { AnalysisDeps, AnalysisRepository } from "./handler";
import { audioDurationMs, runAnalysisEvent } from "./lambda";
import { FakeMeasurer } from "./measure/fake";
import { PollyMeasurer, synthesizeClientFrom } from "./measure/polly";
import { parsePollyVoiceIds, type CueMeasurer } from "./measure/types";
import { draftKey, type BoothCue, type BoothPublisher, type BoothTimeline } from "./publish";
import type { StageRecord } from "./stages";
import { assertObjectKey, type ObjectStore } from "./store";

/**
 * Local run of the analysis pipeline for the gate G1 run and the demo bundle. It uses a folder as the
 * object store and memory for the project, so it needs no bucket, table or Lambda. With `live` set it
 * calls Bedrock and Polly with the caller's own credentials. Without it, it uses the fake drafter and
 * the fake measurer, and the report says so. ffmpeg and ffprobe are always the real programs.
 */

export interface LocalRunOptions {
  clipPath: string;
  outDir: string;
  live: boolean;
}

export interface LocalAdapters {
  media: MediaPort;
  /** Builds the drafter once the object store exists, because the real one reads its images from it. */
  drafter: (store: ObjectStore) => VisionDrafter & CriticModel;
  /** Builds the measurer once the object store and the scratch folder exist. */
  measurer: (store: ObjectStore, workDir: string) => CueMeasurer;
  /** Written to the report. A fake run records "fake". */
  modelId: string;
  voiceIds: readonly string[];
  mode: "fake" | "live";
}

export interface LocalReport {
  mode: "fake" | "live";
  clipName: string;
  clipBytes: number;
  clipSha256: string;
  modelId: string;
  voiceIds: readonly string[];
  startedAt: string;
  wallMs: number;
  outcome: string;
  stages: Array<{ stage: string; state: string; errorCode: string | null; ms: number | null }>;
  counts: {
    shots: number;
    cards: number;
    speechSpans: number;
    cues: number;
    placed: number;
    unplaced: number;
  };
}

/** Folder-backed object store. A key maps to a file under `root`. */
export function directoryStore(root: string): ObjectStore {
  const rootPath = resolve(root);
  const pathFor = (key: string): string => {
    assertObjectKey(key);
    const full = resolve(rootPath, key);
    // A raw string prefix check would accept a sibling folder that shares the root's name
    // (audit finding 9). `relative` compares path components, so only descendants pass.
    const within = relative(rootPath, full);
    if (within === ".." || within.startsWith(`..${sep}`) || isAbsolute(within)) {
      throw new RangeError("Object key leaves the store folder.");
    }
    return full;
  };
  return {
    async download(key, localPath) {
      await copyFile(pathFor(key), localPath);
    },
    async upload(key, localPath) {
      const target = pathFor(key);
      await mkdir(dirname(target), { recursive: true });
      await copyFile(localPath, target);
    },
    async getBytes(key) {
      try {
        return new Uint8Array(await readFile(pathFor(key)));
      } catch {
        return null;
      }
    },
    async putBytes(key, body) {
      const target = pathFor(key);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, body);
    },
    async exists(key) {
      try {
        await stat(pathFor(key));
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** In-memory analysis repository for one project. */
export function localRepository(initial: Project) {
  let project = initial;
  let artifacts: Artifacts = emptyArtifacts();
  const stages = new Map<StageRecord["stage"], StageRecord>();
  const repo: AnalysisRepository = {
    async getProject(id) {
      return project.id === id ? project : null;
    },
    async patchProject(_id, patch) {
      project = { ...project, ...patch };
      return project;
    },
    async getArtifacts() {
      return structuredClone(artifacts);
    },
    async putArtifacts(_id, next) {
      artifacts = structuredClone(next);
    },
    async getStages(id) {
      return [...stages.values()].filter((s) => s.projectId === id).map((s) => structuredClone(s));
    },
    async putStage(record) {
      stages.set(record.stage, structuredClone(record));
    },
    async isCancelRequested() {
      return false;
    },
    async clearCancelRequested() {},
  };
  return { repo, project: () => project, stages: () => [...stages.values()] };
}

/** In-memory Booth publisher. It keeps the cues and the timeline a run writes. */
export function localPublisher() {
  const cues = new Map<string, BoothCue>();
  let timeline: BoothTimeline | null = null;
  const publisher: BoothPublisher = {
    async listCueIds() {
      return new Set(cues.keys());
    },
    async listDrafts() {
      const drafts = new Map<string, BoothCue>();
      for (const cue of cues.values()) {
        const key = draftKey(cue);
        if (key !== null && !drafts.has(key)) drafts.set(key, structuredClone(cue));
      }
      return drafts;
    },
    async putCue(_id, cue) {
      cues.set(cue.id, structuredClone(cue));
    },
    async replaceDraft(_id, cue, storedVersion) {
      if (cues.get(cue.id)?.version !== storedVersion) return false;
      cues.set(cue.id, structuredClone(cue));
      return true;
    },
    async listCues() {
      return [...cues.values()].map((c) => structuredClone(c));
    },
    async putFlag() {
      // A local run shows no review panel, so flags are not kept.
    },
    async getTimeline() {
      return timeline === null ? null : structuredClone(timeline);
    },
    async putTimeline(_id, next, priorVersion) {
      if ((timeline?.version ?? null) !== priorVersion) return false;
      timeline = structuredClone(next);
      return true;
    },
  };
  return { publisher, cues: () => [...cues.values()], timeline: () => timeline };
}

function stageMs(record: StageRecord): number | null {
  if (record.startedAt === undefined || record.endedAt === undefined) return null;
  return Date.parse(record.endedAt) - Date.parse(record.startedAt);
}

/** Runs one analysis over a local clip and writes `report.json`, `report.md` and `analysis.json`. */
export async function runLocal(
  options: LocalRunOptions,
  adapters: LocalAdapters,
  now: () => Date = () => new Date(),
): Promise<Result<LocalReport>> {
  const clipInfo = await stat(options.clipPath).catch(() => null);
  if (clipInfo === null || !clipInfo.isFile())
    return err("E_NOT_FOUND", "The clip file was not found.");
  const outDir = resolve(options.outDir);
  const objectsDir = join(outDir, "objects");
  const workDir = join(outDir, "work");
  await mkdir(objectsDir, { recursive: true });
  await mkdir(workDir, { recursive: true });

  const store = directoryStore(objectsDir);
  const projectId = randomUUID().replaceAll("-", "");
  const videoKey = `projects/${projectId}/source`;
  await store.upload(videoKey, options.clipPath, "video/mp4");
  const clipBytes = await readFile(options.clipPath);
  const clipName = basename(options.clipPath);
  const created = now();
  const project: Project = {
    id: projectId,
    title: clipName,
    videoKey,
    durationMs: 0,
    state: "created",
    createdAt: created.toISOString(),
  };
  const local = localRepository(project);
  const published = localPublisher();
  const deps: AnalysisDeps = {
    repo: local.repo,
    store,
    media: adapters.media,
    drafter: adapters.drafter(store),
    measurer: adapters.measurer(store, workDir),
    cache: objectDescriptionCache(store),
    modelId: adapters.modelId,
    voiceIds: adapters.voiceIds,
    newId: () => randomUUID(),
    workDir,
    now,
    monotonicMs: () => performance.now(),
  };

  const startedMs = performance.now();
  const result = await runAnalysisEvent(deps, { kind: "analysis", projectId }, published.publisher);
  const wallMs = Math.round(performance.now() - startedMs);
  if (!result.ok) return result;

  const { artifacts, schedule, stages } = result.value;
  const report: LocalReport = {
    mode: adapters.mode,
    clipName,
    clipBytes: clipBytes.byteLength,
    clipSha256: createHash("sha256").update(clipBytes).digest("hex"),
    modelId: adapters.modelId,
    voiceIds: adapters.voiceIds,
    startedAt: created.toISOString(),
    wallMs,
    outcome: result.value.outcome,
    stages: stages.map((s) => ({
      stage: s.stage,
      state: s.state,
      errorCode: s.errorCode ?? null,
      ms: stageMs(s),
    })),
    counts: {
      shots: artifacts.shots.length,
      cards: artifacts.cards.length,
      speechSpans: artifacts.speech.length,
      cues: published.cues().length,
      placed: schedule?.placed.length ?? 0,
      unplaced: schedule?.unplaced.length ?? 0,
    },
  };
  await writeFile(join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n");
  await writeFile(
    join(outDir, "analysis.json"),
    JSON.stringify(
      { projectId, artifacts, cues: published.cues(), timeline: published.timeline(), schedule },
      null,
      2,
    ) + "\n",
  );
  await writeFile(join(outDir, "report.md"), reportMarkdown(report));
  await rm(workDir, { recursive: true, force: true });
  return ok(report);
}

/** The text of `report.md`. It states the mode and records only what the run measured. */
export function reportMarkdown(report: LocalReport): string {
  const modeLine =
    report.mode === "live"
      ? `Live run. Bedrock model \`${report.modelId}\` and Polly voices ${report.voiceIds.join(", ")}.`
      : "Fake run. The drafter and the measurer were the fake adapters, so the cue text and lengths are not model output and not measurements. ffmpeg and ffprobe were real.";
  const rows = report.stages
    .map(
      (s) =>
        `| ${s.stage} | ${s.state} | ${s.errorCode ?? "none"} | ${s.ms === null ? "not recorded" : `${s.ms} ms`} |`,
    )
    .join("\n");
  return [
    "# Local analysis run",
    "",
    modeLine,
    "",
    `- Clip: ${report.clipName}, ${report.clipBytes} bytes, SHA-256 ${report.clipSha256}`,
    `- Started (UTC): ${report.startedAt}`,
    `- Wall time of the whole run: ${report.wallMs} ms`,
    `- Outcome: ${report.outcome}`,
    `- Counts: ${report.counts.shots} shots, ${report.counts.cards} title cards, ${report.counts.speechSpans} speech spans, ${report.counts.cues} cues, ${report.counts.placed} placed, ${report.counts.unplaced} unplaced`,
    "",
    "| Stage | State | Error code | Time |",
    "| --- | --- | --- | --- |",
    rows,
    "",
    "This report records no cost. Read the cost for a live run from the AWS bill, and record it in `docs/COST.md` with its source.",
    "",
  ].join("\n");
}

const USAGE =
  "usage: run-local-analysis --clip <file> [--out <folder>] [--live --confirm-cost]\n" +
  "Without --live the run uses fake adapters. --live calls Bedrock and Polly with your own credentials and can cost money.\n";

/** Reads the command line. Returns a message and no options when the arguments are not valid. */
export function parseLocalArgs(
  argv: readonly string[],
  date: string,
): Result<LocalRunOptions & { confirmCost: boolean }> {
  let clip: string | undefined;
  let out: string | undefined;
  let live = false;
  let confirmCost = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--clip") clip = argv[(i += 1)];
    else if (arg === "--out") out = argv[(i += 1)];
    else if (arg === "--live") live = true;
    else if (arg === "--confirm-cost") confirmCost = true;
    else return err("E_VALIDATION", `Unknown argument: ${String(arg).slice(0, 40)}\n${USAGE}`);
  }
  if (!clip) return err("E_VALIDATION", `--clip is required.\n${USAGE}`);
  if (live && !confirmCost) {
    return err(
      "E_VALIDATION",
      `--live needs --confirm-cost, because it calls paid services.\n${USAGE}`,
    );
  }
  return ok({
    clipPath: clip,
    outDir: out ?? join("evidence", "runs", `${date}-local-run`),
    live,
    confirmCost,
  });
}

/** Builds the adapters. Live needs AWS_REGION, BEDROCK_MODEL_ID and POLLY_VOICE_IDS, and names the missing one. */
export function buildAdapters(
  live: boolean,
  env: Record<string, string | undefined>,
): Result<LocalAdapters> {
  const media = createFfmpegMedia();
  if (!live) {
    const voiceIds = ["Joanna"];
    return ok({
      media,
      drafter: () => new FakeDrafter(),
      measurer: (store) => new FakeMeasurer(store, voiceIds),
      modelId: "fake",
      voiceIds,
      mode: "fake",
    });
  }
  const region = env.AWS_REGION?.trim();
  if (!region) return err("E_VALIDATION", "AWS_REGION is not set.");
  const model = modelIdFromEnv(env);
  if (!model.ok) return err("E_VALIDATION", "BEDROCK_MODEL_ID is not set.");
  const voices = parsePollyVoiceIds(env.POLLY_VOICE_IDS);
  if (!voices.ok) return voices;
  const voiceIds = voices.value;
  const bedrock = new BedrockRuntimeClient({ region });
  const polly = new PollyClient({ region });
  return ok({
    media,
    drafter: (store) =>
      new BedrockDrafter({
        modelId: model.value,
        client: converseClientFrom(bedrock),
        loadImage: async (key) => {
          const bytes = await store.getBytes(key);
          if (bytes === null) throw new Error("The image object is missing.");
          return bytes;
        },
      }),
    measurer: (store, workDir) =>
      new PollyMeasurer({
        client: synthesizeClientFrom(polly),
        store,
        voiceIds,
        durationOf: (audio) => audioDurationMs(audio, workDir),
      }),
    modelId: model.value,
    voiceIds,
    mode: "live",
  });
}

/** Command line entry. Returns the process exit code. */
export async function main(
  argv: readonly string[],
  env: Record<string, string | undefined>,
): Promise<number> {
  const parsed = parseLocalArgs(argv, new Date().toISOString().slice(0, 10));
  if (!parsed.ok) {
    process.stderr.write(`${parsed.error.message}\n`);
    return 2;
  }
  for (const binary of ["ffmpeg", "ffprobe"] as const) {
    if (!binaryAvailable(binary)) {
      process.stderr.write(`${binary} was not found on PATH. Install it and try again.\n`);
      return 2;
    }
  }
  const adapters = buildAdapters(parsed.value.live, env);
  if (!adapters.ok) {
    process.stderr.write(`${adapters.error.message}\n`);
    return 2;
  }
  const result = await runLocal(parsed.value, adapters.value);
  if (!result.ok) {
    process.stderr.write(`${result.error.code}: ${result.error.message}\n`);
    return 1;
  }
  process.stdout.write(`${reportMarkdown(result.value)}\nFiles are in ${parsed.value.outDir}\n`);
  return result.value.outcome === "done" ? 0 : 1;
}

import { readFile, writeFile } from "node:fs/promises";
import type { Millis, Project } from "../../../core/src/index";
import type { Interval } from "../../../core/src/intervals";
import { ok, type Result } from "../../../core/src/result";
import { emptyArtifacts, type Artifacts } from "../../src/artifacts";
import type { LumaSample } from "../../src/ffmpeg/black";
import type { MediaPort } from "../../src/ffmpeg/media";
import type { ProbeResult } from "../../src/ffmpeg/probe";
import type { AnalysisRepository } from "../../src/handler";
import type { ObjectStore } from "../../src/store";
import type { StageRecord } from "../../src/stages";

/** In-memory repository. Records every stage write so tests can check the write order. */
export function memoryRepository(initial: Project | null, cancelRequested = false) {
  const state = {
    project: initial,
    artifacts: emptyArtifacts() as Artifacts,
    cancel: cancelRequested,
    stageWrites: [] as StageRecord[],
    latest: new Map<StageRecord["stage"], StageRecord>(),
  };
  const repo: AnalysisRepository = {
    async getProject(projectId) {
      return state.project?.id === projectId ? state.project : null;
    },
    async patchProject(_projectId, patch) {
      if (state.project === null) throw new Error("The project is not stored.");
      state.project = { ...state.project, ...patch };
      return state.project;
    },
    async getArtifacts() {
      return structuredClone(state.artifacts);
    },
    async putArtifacts(_projectId, artifacts) {
      state.artifacts = structuredClone(artifacts);
    },
    async getStages(projectId) {
      return [...state.latest.values()]
        .filter((r) => r.projectId === projectId)
        .map((r) => structuredClone(r));
    },
    async putStage(record) {
      state.stageWrites.push(structuredClone(record));
      state.latest.set(record.stage, structuredClone(record));
    },
    async isCancelRequested() {
      return state.cancel;
    },
    async clearCancelRequested() {
      state.cancel = false;
    },
  };
  return { repo, state };
}

/** In-memory object store. Downloads and uploads move real bytes between the map and local files. */
export function memoryStore(seed: Record<string, Uint8Array> = {}) {
  const objects = new Map<string, Uint8Array>(Object.entries(seed));
  const store: ObjectStore = {
    async download(key, localPath) {
      const bytes = objects.get(key);
      if (!bytes) throw new Error("missing object");
      await writeFile(localPath, bytes);
    },
    async upload(key, localPath) {
      objects.set(key, new Uint8Array(await readFile(localPath)));
    },
    async getBytes(key) {
      return objects.get(key) ?? null;
    },
    async putBytes(key, body) {
      objects.set(key, new Uint8Array(body));
    },
    async exists(key) {
      return objects.has(key);
    },
    async sizeOf(key) {
      return objects.get(key)?.byteLength ?? null;
    },
  };
  return { store, objects };
}

export interface MediaCall {
  op: "probe" | "sceneCuts" | "blackSpans" | "lumaSamples" | "silenceSpans" | "frameAt";
  timeMs?: Millis;
  stage?: string;
}

export interface FakeMediaOptions {
  probe?: Result<ProbeResult>;
  cuts?: Result<Millis[]>;
  black?: Result<Interval[]>;
  luma?: Result<LumaSample[]>;
  silence?: Result<Interval[]>;
  /** Called for each frame. Return a result, or a promise that never settles to test timeouts. */
  frame?: (timeMs: Millis, outPath: string, signal?: AbortSignal) => Promise<Result<void>>;
}

export const DEFAULT_PROBE: ProbeResult = {
  durationMs: 6000,
  container: "mp4",
  videoCodec: "h264",
  audioCodec: "aac",
  width: 320,
  height: 240,
  frameRateNumerator: 25,
  frameRateDenominator: 1,
  frameRateVariable: false,
};

/**
 * Fake media port. Frame calls write a small file with the time in it, so the object store gets
 * real bytes. Every call is recorded.
 */
export function fakeMedia(options: FakeMediaOptions = {}) {
  const calls: MediaCall[] = [];
  const writeFrame = async (timeMs: Millis, outPath: string): Promise<Result<void>> => {
    await writeFile(outPath, `frame@${timeMs}`);
    return ok(undefined);
  };
  const port: MediaPort = {
    async probe() {
      calls.push({ op: "probe" });
      return options.probe ?? ok(DEFAULT_PROBE);
    },
    async sceneCuts() {
      calls.push({ op: "sceneCuts" });
      return options.cuts ?? ok([2000, 2400, 5000]);
    },
    async blackSpans() {
      calls.push({ op: "blackSpans" });
      return options.black ?? ok([{ start: 5000, end: 6000 }]);
    },
    async lumaSamples() {
      calls.push({ op: "lumaSamples" });
      return (
        options.luma ??
        ok([
          { ptsMs: 5000, luma: 0.02 },
          { ptsMs: 5500, luma: 0.03 },
        ])
      );
    },
    async silenceSpans() {
      calls.push({ op: "silenceSpans" });
      // The last second is silent too, so speech never overlaps the default title-card block at
      // 5000-6000 (core now rejects an overlapping read-aloud block as invalid input).
      return (
        options.silence ??
        ok([
          { start: 1000, end: 2000 },
          { start: 5000, end: 6000 },
        ])
      );
    },
    async frameAt(_file, timeMs, outPath, stage, signal) {
      calls.push({ op: "frameAt", timeMs, stage });
      return options.frame ? options.frame(timeMs, outPath, signal) : writeFrame(timeMs, outPath);
    },
  };
  return { port, calls };
}

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PutItemCommand, type DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project } from "../../core/src/index";
import { err } from "../../core/src/result";
import { emptyArtifacts } from "../src/artifacts";
import { objectDescriptionCache } from "../src/cache";
import { FakeDrafter } from "../src/drafter/fake";
import {
  audioDurationMs,
  handler,
  parseAnalysisEvent,
  runAnalysisEvent,
  scratchDir,
  workerSettingsFrom,
} from "../src/lambda";
import type { AnalysisDeps } from "../src/handler";
import { FakeMeasurer } from "../src/measure/fake";
import { DynamoAnalysisRepository, DynamoBoothPublisher } from "../src/repository";
import type { BoothCue, BoothTimeline } from "../src/publish";
import { STAGE_NAMES, type StageRecord } from "../src/stages";
import { dynamoFake, memoryPublisher } from "./support/booth";
import { fakeMedia, memoryRepository, memoryStore } from "./support/memory";

// T-025: the Lambda entry point runs the analysis with fake adapters. No AWS call is made.

const PROJECT_ID = "0123456789abcdef0123456789abcdef";
const VOICES = ["Joanna", "Matthew"];
const NOW = new Date("2026-01-01T00:00:00.000Z");

const PROJECT: Project = {
  id: PROJECT_ID,
  title: "Test clip",
  videoKey: `uploads/${PROJECT_ID}/source.mp4`,
  durationMs: 0,
  state: "created",
  createdAt: "2026-01-01T00:00:00.000Z",
};

/** A project item as the Booth stores it: JSON in `body` under the PROJECTS key. */
function projectItem(project: Project) {
  return {
    pk: { S: "PROJECTS" },
    sk: { S: PROJECT_ID },
    body: { S: JSON.stringify(project) },
  };
}

/** A run record as the Booth stores it: JSON in `body` under the run key. */
function runItem(run: Record<string, unknown>) {
  return {
    pk: { S: `PROJECT#${PROJECT_ID}` },
    sk: { S: "RUN" },
    body: { S: JSON.stringify(run) },
  };
}

let workDir = "";

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "gn-lambda-"));
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

function stageRecord(stage: StageRecord["stage"], state: StageRecord["state"]): StageRecord {
  return {
    projectId: PROJECT_ID,
    stage,
    state,
    failedShots: [],
    updatedAt: NOW.toISOString(),
  };
}

function fakeDeps(project: Project | null = PROJECT) {
  const repo = memoryRepository(project);
  const store = memoryStore({ [PROJECT.videoKey]: new Uint8Array([1, 2, 3]) });
  const deps: AnalysisDeps = {
    repo: repo.repo,
    store: store.store,
    media: fakeMedia().port,
    drafter: new FakeDrafter(),
    measurer: new FakeMeasurer(store.store, VOICES),
    cache: objectDescriptionCache(store.store),
    modelId: "model-a",
    voiceIds: VOICES,
    newId: () => `id-${Math.random().toString(16).slice(2)}`,
    workDir,
    now: () => NOW,
    monotonicMs: () => performance.now(),
  };
  return { deps, repo, store };
}

describe("parseAnalysisEvent", () => {
  it("accepts the event the Booth sends for a resume", () => {
    expect(
      parseAnalysisEvent({ kind: "analysis", projectId: PROJECT_ID, retry: { resume: true } }),
    ).toEqual({
      ok: true,
      value: { kind: "analysis", projectId: PROJECT_ID, retry: { resume: true } },
    });
  });

  it("refuses an event of another kind", () => {
    expect(parseAnalysisEvent({ kind: "other", projectId: PROJECT_ID })).toEqual(
      err("E_VALIDATION", "The event kind is not analysis."),
    );
  });

  it("refuses a project id that is not 32 lowercase hex characters", () => {
    expect(parseAnalysisEvent({ kind: "analysis", projectId: "../etc" })).toEqual(
      err("E_VALIDATION", "The project id is not valid."),
    );
  });

  it("refuses a resume flag that is not a boolean", () => {
    const parsed = parseAnalysisEvent({
      kind: "analysis",
      projectId: PROJECT_ID,
      retry: { resume: "yes" },
    });
    expect(parsed).toEqual(err("E_VALIDATION", "resume must be a boolean."));
  });
});

describe("audioDurationMs (audit finding 8)", () => {
  it("returns a coded Result when the scratch file cannot be written", async () => {
    const missing = join(workDir, "no-such-folder");
    expect(await audioDurationMs(new Uint8Array([1, 2, 3]), missing)).toEqual(
      err("E_INTERNAL", "The rendered audio could not be written to scratch space."),
    );
  });
});

describe("scratchDir (audit finding 2)", () => {
  it("gives every invocation its own folder, even for the same kind", () => {
    const first = scratchDir("analysis");
    const second = scratchDir("analysis");
    expect(first).not.toBe(second);
    expect(first).toMatch(/analysis-[0-9a-f-]{36}$/);
  });
});

describe("workerSettingsFrom", () => {
  const full = {
    S3_BUCKET: "bucket",
    DDB_TABLE: "table",
    BEDROCK_MODEL_ID: "model-a",
    POLLY_VOICE_IDS: " Joanna , Matthew ",
  };

  it("names the variable that is missing and never a value", () => {
    expect(workerSettingsFrom({ ...full, S3_BUCKET: undefined })).toEqual(
      err("E_VALIDATION", "S3_BUCKET is not set."),
    );
    expect(workerSettingsFrom({ ...full, POLLY_VOICE_IDS: " , " })).toEqual(
      err("E_VALIDATION", "POLLY_VOICE_IDS is not set."),
    );
  });

  it("reads the settings and trims the voice list", () => {
    expect(workerSettingsFrom(full)).toEqual({
      ok: true,
      value: { bucket: "bucket", table: "table", modelId: "model-a", voiceIds: VOICES },
    });
  });

  it("refuses a voice id that Amazon Polly does not have (audit finding 10)", () => {
    expect(workerSettingsFrom({ ...full, POLLY_VOICE_IDS: "Joanna,NotAPollyVoice" })).toEqual(
      err("E_VALIDATION", "POLLY_VOICE_IDS contains a voice that Amazon Polly does not have."),
    );
  });
});

describe("runAnalysisEvent with fake adapters", () => {
  it("runs every stage to done for a valid event", async () => {
    const { deps, repo } = fakeDeps();
    const { publisher } = memoryPublisher();
    const result = await runAnalysisEvent(
      deps,
      { kind: "analysis", projectId: PROJECT_ID },
      publisher,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.outcome).toBe("done");
    expect(result.value.stages.map((s) => s.stage)).toEqual([...STAGE_NAMES]);
    expect(result.value.stages.every((s) => s.state === "done")).toBe(true);
    expect(repo.state.project?.state).toBe("drafted");
  });

  it("returns E_NOT_FOUND for a project that does not exist", async () => {
    const { deps } = fakeDeps(null);
    const { publisher, state } = memoryPublisher();
    expect(
      await runAnalysisEvent(deps, { kind: "analysis", projectId: PROJECT_ID }, publisher),
    ).toEqual(err("E_NOT_FOUND", "Project not found."));
    expect(state.cueWrites).toBe(0);
    expect(state.timelineWrites).toBe(0);
  });

  it("makes no pipeline call for an event it refuses", async () => {
    const { deps, repo } = fakeDeps();
    const { publisher } = memoryPublisher();
    const result = await runAnalysisEvent(deps, { kind: "other" }, publisher);
    expect(result).toEqual(err("E_VALIDATION", "The event kind is not analysis."));
    expect(repo.state.stageWrites).toEqual([]);
  });
});

describe("handler", () => {
  it("rejects a bad event before any AWS call", async () => {
    expect(await handler({ kind: "analysis", projectId: "not-hex" })).toEqual({
      outcome: "rejected",
      code: "E_VALIDATION",
    });
  });
});

describe("DynamoAnalysisRepository", () => {
  it("writes a stage record and reads it back by the stage prefix", async () => {
    const { client, fake } = dynamoFake();
    const store = memoryStore();
    const repo = new DynamoAnalysisRepository(client, "table", store.store);
    await repo.putStage(stageRecord("probe", "done"));
    await repo.putStage(stageRecord("shots", "running"));
    expect(await repo.getStages(PROJECT_ID)).toEqual([
      stageRecord("probe", "done"),
      stageRecord("shots", "running"),
    ]);
    expect(fake.items.has(`PROJECT#${PROJECT_ID}|STAGE#probe`)).toBe(true);
  });

  it("reads the Booth project item and writes the worker fields under the same key", async () => {
    const { client, fake } = dynamoFake();
    const store = memoryStore();
    const repo = new DynamoAnalysisRepository(client, "table", store.store);
    fake.items.set(`PROJECTS|${PROJECT_ID}`, projectItem(PROJECT));
    expect(await repo.getProject(PROJECT_ID)).toEqual(PROJECT);
    expect(await repo.patchProject(PROJECT_ID, { durationMs: 4000, state: "analyzed" })).toEqual({
      ...PROJECT,
      durationMs: 4000,
      state: "analyzed",
    });
    expect(await repo.getProject(PROJECT_ID)).toMatchObject({ durationMs: 4000 });
  });

  it("keeps a project edit the Booth makes after the worker reads the project", async () => {
    const { fake } = dynamoFake();
    const store = memoryStore();
    const key = `PROJECTS|${PROJECT_ID}`;
    fake.items.set(key, projectItem(PROJECT));
    let boothWrote = false;
    // The Booth saves a new cast between the worker's read and the worker's write.
    const racing = {
      send(command: unknown) {
        if (command instanceof PutItemCommand && !boothWrote) {
          boothWrote = true;
          fake.items.set(key, projectItem({ ...PROJECT, cast: ["Ada"] }));
        }
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoAnalysisRepository(racing, "table", store.store);
    const merged = await repo.patchProject(PROJECT_ID, { durationMs: 6000 });
    expect(boothWrote).toBe(true);
    expect(merged).toMatchObject({ durationMs: 6000, cast: ["Ada"] });
    expect(JSON.parse(fake.items.get(key)?.body?.S ?? "{}")).toMatchObject({
      durationMs: 6000,
      cast: ["Ada"],
    });
  });

  it("retries a project patch through repeated Booth edits and keeps every edit", async () => {
    const { fake } = dynamoFake();
    const store = memoryStore();
    const key = `PROJECTS|${PROJECT_ID}`;
    fake.items.set(key, projectItem(PROJECT));
    let conflicts = 11;
    // The Booth changes the body just before each of the worker's first eleven writes.
    const racing = {
      async send(command: unknown) {
        if (command instanceof PutItemCommand && conflicts > 0) {
          conflicts -= 1;
          const stored = JSON.parse(fake.items.get(key)?.body?.S ?? "{}") as Record<
            string,
            unknown
          >;
          fake.items.set(key, {
            pk: { S: "PROJECTS" },
            sk: { S: PROJECT_ID },
            body: { S: JSON.stringify({ ...stored, [`edited${conflicts}`]: true }) },
          });
        }
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoAnalysisRepository(racing, "table", store.store);
    const merged = await repo.patchProject(PROJECT_ID, { durationMs: 6000 });
    expect(conflicts).toBe(0);
    expect(merged).toMatchObject({ durationMs: 6000, edited0: true, edited10: true });
    expect(JSON.parse(fake.items.get(key)?.body?.S ?? "{}")).toMatchObject({
      durationMs: 6000,
      edited0: true,
      edited10: true,
    });
  });

  it("stops with a clear error after the retry budget when every write conflicts", async () => {
    const { fake } = dynamoFake();
    const store = memoryStore();
    const key = `PROJECTS|${PROJECT_ID}`;
    fake.items.set(key, projectItem(PROJECT));
    let writes = 0;
    const racing = {
      async send(command: unknown) {
        if (command instanceof PutItemCommand) {
          writes += 1;
          fake.items.set(key, {
            pk: { S: "PROJECTS" },
            sk: { S: PROJECT_ID },
            body: { S: JSON.stringify({ ...PROJECT, tick: writes }) },
          });
        }
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoAnalysisRepository(racing, "table", store.store);
    await expect(repo.patchProject(PROJECT_ID, { durationMs: 6000 })).rejects.toThrow(
      "The project changed too often to update.",
    );
    expect(writes).toBeGreaterThan(3);
    expect(writes).toBeLessThanOrEqual(12);
  });

  it("clears a cancel request and keeps the Booth run fields", async () => {
    const { client, fake } = dynamoFake();
    const store = memoryStore();
    const repo = new DynamoAnalysisRepository(client, "table", store.store);
    const run = {
      active: true,
      cancelRequested: true,
      startedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:01.000Z",
    };
    fake.items.set(`PROJECT#${PROJECT_ID}|RUN`, {
      pk: { S: `PROJECT#${PROJECT_ID}` },
      sk: { S: "RUN" },
      body: { S: JSON.stringify(run) },
    });
    expect(await repo.isCancelRequested(PROJECT_ID)).toBe(true);
    await repo.clearCancelRequested(PROJECT_ID);
    expect(await repo.isCancelRequested(PROJECT_ID)).toBe(false);
    const stored = JSON.parse(fake.items.get(`PROJECT#${PROJECT_ID}|RUN`)?.body?.S ?? "{}");
    expect(stored).toEqual({ ...run, cancelRequested: false });
  });

  it("keeps a cancel the Booth writes after the worker reads the run (N-06, REQ-STU-025)", async () => {
    const { fake } = dynamoFake();
    const store = memoryStore();
    const key = `PROJECT#${PROJECT_ID}|RUN`;
    const seen = {
      active: true,
      cancelRequested: true,
      startedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:01.000Z",
    };
    fake.items.set(key, runItem(seen));
    let boothWrote = false;
    // The Booth sets a new cancel between the worker's read and the worker's write.
    const racing = {
      send(command: unknown) {
        if (command instanceof PutItemCommand && !boothWrote) {
          boothWrote = true;
          fake.items.set(key, runItem({ ...seen, updatedAt: "2026-01-01T00:00:09.000Z" }));
        }
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoAnalysisRepository(racing, "table", store.store);
    await repo.clearCancelRequested(PROJECT_ID);
    expect(boothWrote).toBe(true);
    expect(await repo.isCancelRequested(PROJECT_ID)).toBe(true);
    const stored = JSON.parse(fake.items.get(key)?.body?.S ?? "{}");
    expect(stored.updatedAt).toBe("2026-01-01T00:00:09.000Z");
  });

  it("stores artifacts as one JSON object in the bucket and reads them back", async () => {
    const { client } = dynamoFake();
    const store = memoryStore();
    const repo = new DynamoAnalysisRepository(client, "table", store.store);
    expect(await repo.getArtifacts(PROJECT_ID)).toEqual(emptyArtifacts());
    const artifacts = { ...emptyArtifacts(), speech: [{ start: 0, end: 500 }] };
    await repo.putArtifacts(PROJECT_ID, artifacts);
    expect(store.objects.has(`artifacts/${PROJECT_ID}.json`)).toBe(true);
    expect(await repo.getArtifacts(PROJECT_ID)).toEqual(artifacts);
  });
});

describe("DynamoBoothPublisher", () => {
  const cue: BoothCue = {
    id: "c1",
    shotId: "s1",
    text: "A ship rocks at anchor.",
    anchor: 1000,
    duration: 800,
    status: "approved",
    confidence: 0.9,
    version: 3,
  };
  const timeline: BoothTimeline = {
    version: 2,
    speech: [],
    readAloud: [],
    shots: [],
    corrections: [],
  };

  it("writes the version as a top-level attribute that matches the body (REQ-STU-027, REQ-SPC-005)", async () => {
    const { client, fake } = dynamoFake();
    const publisher = new DynamoBoothPublisher(client, "table");
    await publisher.putCue(PROJECT_ID, cue);
    await publisher.putTimeline(PROJECT_ID, timeline, null);

    const storedCue = fake.items.get(`PROJECT#${PROJECT_ID}|CUE#c1`);
    expect(storedCue?.version).toEqual({ N: "3" });
    expect(JSON.parse(storedCue?.body?.S ?? "{}")).toMatchObject({ version: 3 });

    const storedTimeline = fake.items.get(`PROJECT#${PROJECT_ID}|TIMELINE`);
    expect(storedTimeline?.version).toEqual({ N: "2" });
    expect(JSON.parse(storedTimeline?.body?.S ?? "{}")).toMatchObject({ version: 2 });
  });
});

describe("run end (audit findings 2 and 9)", () => {
  const key = `PROJECT#${PROJECT_ID}|RUN`;
  const active = {
    active: true,
    cancelRequested: false,
    startedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    attempt: "attempt-1",
  };

  it("ends the run it belongs to and writes active as a top-level attribute", async () => {
    const { client, fake } = dynamoFake();
    fake.items.set(key, runItem(active));
    const repo = new DynamoAnalysisRepository(client, "table", memoryStore().store);
    await repo.endRun(PROJECT_ID, "attempt-1", "2026-01-01T00:05:00.000Z");
    const item = fake.items.get(key);
    expect(JSON.parse(item?.body?.S ?? "{}").active).toBe(false);
    expect(item?.active).toEqual({ BOOL: false });
  });

  it("leaves a newer run with another attempt active", async () => {
    const { client, fake } = dynamoFake();
    fake.items.set(key, runItem({ ...active, attempt: "attempt-2" }));
    const repo = new DynamoAnalysisRepository(client, "table", memoryStore().store);
    await repo.endRun(PROJECT_ID, "attempt-1", "2026-01-01T00:05:00.000Z");
    expect(JSON.parse(fake.items.get(key)?.body?.S ?? "{}").active).toBe(true);
  });

  it("keeps the top-level active attribute when it clears a cancel request", async () => {
    const { client, fake } = dynamoFake();
    fake.items.set(key, runItem({ ...active, cancelRequested: true }));
    const repo = new DynamoAnalysisRepository(client, "table", memoryStore().store);
    await repo.clearCancelRequested(PROJECT_ID);
    expect(fake.items.get(key)?.active).toEqual({ BOOL: true });
  });
});

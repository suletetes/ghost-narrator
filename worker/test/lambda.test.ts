import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
} from "@aws-sdk/client-dynamodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Project } from "../../core/src/index";
import { err } from "../../core/src/result";
import { emptyArtifacts } from "../src/artifacts";
import { objectDescriptionCache } from "../src/cache";
import { FakeDrafter } from "../src/drafter/fake";
import { handler, parseAnalysisEvent, runAnalysisEvent, workerSettingsFrom } from "../src/lambda";
import type { AnalysisDeps } from "../src/handler";
import { FakeMeasurer } from "../src/measure/fake";
import { DynamoAnalysisRepository } from "../src/repository";
import { STAGE_NAMES, type StageRecord } from "../src/stages";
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

let workDir = "";

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "gn-lambda-"));
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

/** A DynamoDB stand-in for the three commands the adapter sends. Items are kept by pk and sk. */
class FakeDynamo {
  readonly items = new Map<string, Record<string, { S: string }>>();

  async send(command: unknown): Promise<unknown> {
    if (command instanceof PutItemCommand) {
      const item = command.input.Item as Record<string, { S: string }>;
      this.items.set(`${item.pk.S}|${item.sk.S}`, item);
      return {};
    }
    if (command instanceof GetItemCommand) {
      const key = command.input.Key as Record<string, { S: string }>;
      return { Item: this.items.get(`${key.pk.S}|${key.sk.S}`) };
    }
    if (command instanceof QueryCommand) {
      const values = command.input.ExpressionAttributeValues as Record<string, { S: string }>;
      const pk = values[":pk"]?.S;
      const prefix = values[":sk"]?.S ?? "";
      const found = [...this.items.values()].filter(
        (item) => item.pk.S === pk && item.sk.S.startsWith(prefix),
      );
      return { Items: found };
    }
    throw new Error("Unexpected command in the fake.");
  }
}

function dynamoFake() {
  const fake = new FakeDynamo();
  return { fake, client: fake as unknown as DynamoDBClient };
}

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
});

describe("runAnalysisEvent with fake adapters", () => {
  it("runs every stage to done for a valid event", async () => {
    const { deps, repo } = fakeDeps();
    const result = await runAnalysisEvent(deps, {
      kind: "analysis",
      projectId: PROJECT_ID,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.outcome).toBe("done");
    expect(result.value.stages.map((s) => s.stage)).toEqual([...STAGE_NAMES]);
    expect(result.value.stages.every((s) => s.state === "done")).toBe(true);
    expect(repo.state.project?.state).toBe("drafted");
  });

  it("returns E_NOT_FOUND for a project that does not exist", async () => {
    const { deps } = fakeDeps(null);
    expect(await runAnalysisEvent(deps, { kind: "analysis", projectId: PROJECT_ID })).toEqual(
      err("E_NOT_FOUND", "Project not found."),
    );
  });

  it("makes no pipeline call for an event it refuses", async () => {
    const { deps, repo } = fakeDeps();
    const result = await runAnalysisEvent(deps, { kind: "other" });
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

  it("reads the Booth project item and writes it back under the same key", async () => {
    const { client, fake } = dynamoFake();
    const store = memoryStore();
    const repo = new DynamoAnalysisRepository(client, "table", store.store);
    await repo.putProject(PROJECT);
    expect(await repo.getProject(PROJECT_ID)).toEqual(PROJECT);
    expect(fake.items.has(`PROJECTS|${PROJECT_ID}`)).toBe(true);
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

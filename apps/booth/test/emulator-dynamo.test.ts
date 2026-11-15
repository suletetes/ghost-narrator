// @vitest-environment node
import { CreateTableCommand, DeleteTableCommand, GetItemCommand } from "@aws-sdk/client-dynamodb";
import type { Decision, Project } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getRepository } from "../lib/repository";
import { DynamoRepository } from "../lib/repository/dynamo";
import {
  DuplicateDecisionError,
  EMPTY_TIMELINE,
  VersionConflictError,
  type FlagRecord,
  type RunRecord,
  type StoredCue,
  type Timeline,
} from "../lib/repository/types";
import {
  assertLocalEmulator,
  dynamoTestClient,
  emulatorEndpoint,
  isMissingResource,
  uniqueName,
} from "./support/emulator";

// Runs only when AWS_ENDPOINT_URL points at a local Moto server on 127.0.0.1. Without it, every test
// is skipped. Use the IP address, not localhost, to match the S3 suite's addressing assumptions.
const endpoint = emulatorEndpoint();

const NOW = "2026-11-13T10:00:00.000Z";

/** Each test uses its own project id, so the tests do not see each other's records. */
function project(id: string, overrides: Partial<Project> = {}): Project {
  return {
    id,
    title: `Clip ${id}`,
    videoKey: `videos/${id}.mp4`,
    durationMs: 60_000,
    state: "created",
    createdAt: NOW,
    ownerSessionId: "owner-a",
    ...overrides,
  };
}

function cue(id: string, overrides: Partial<StoredCue> = {}): StoredCue {
  return {
    id,
    shotId: "s1",
    text: `Cue ${id}`,
    anchor: 1000,
    duration: 800,
    status: "draft",
    confidence: 0.9,
    version: 1,
    ...overrides,
  };
}

function decision(id: string, at: string, cueId = "c1"): Decision {
  return {
    id,
    cueId,
    action: "approve",
    actor: "describer:ab12cd",
    at,
    from: "draft",
    to: "approved",
  };
}

function run(overrides: Partial<RunRecord> = {}): RunRecord {
  return {
    active: true,
    cancelRequested: false,
    startedAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function flag(id: string, cueId: string): FlagRecord {
  return {
    id,
    cueId,
    action: "flag",
    actor: "describer:ab12cd",
    at: NOW,
    from: "draft",
    to: "draft",
  };
}

function stage(projectId: string, overrides: Partial<StageRecord> = {}): StageRecord {
  return {
    projectId,
    stage: "shots",
    state: "done",
    failedShots: [],
    startedAt: NOW,
    endedAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

describe.skipIf(endpoint === undefined)("DynamoDB emulator", () => {
  const table = uniqueName("booth-test");
  let client: ReturnType<typeof dynamoTestClient>;
  let repo: DynamoRepository;
  let restoreEnv: () => void = () => {};

  beforeAll(async () => {
    restoreEnv = assertLocalEmulator(endpoint ?? "");
    client = dynamoTestClient(endpoint ?? "");
    await client.send(
      new CreateTableCommand({
        TableName: table,
        KeySchema: [
          { AttributeName: "pk", KeyType: "HASH" },
          { AttributeName: "sk", KeyType: "RANGE" },
        ],
        AttributeDefinitions: [
          { AttributeName: "pk", AttributeType: "S" },
          { AttributeName: "sk", AttributeType: "S" },
        ],
        BillingMode: "PAY_PER_REQUEST",
      }),
    );
    repo = new DynamoRepository(client, table);
  });

  afterAll(async () => {
    restoreEnv();
    if (!client) return;
    try {
      await client.send(new DeleteTableCommand({ TableName: table }));
    } catch (err) {
      if (!isMissingResource(err)) throw err;
    } finally {
      client.destroy();
    }
  });

  describe("project records", () => {
    it("stores a project, returns it on read, and lists it", async () => {
      const id = uniqueName("p");
      await repo.putProject(project(id));
      expect(await repo.getProject(id)).toEqual(project(id));
      expect((await repo.listProjects()).map((p) => p.id)).toContain(id);
    });

    it("returns null for an unknown project id", async () => {
      expect(await repo.getProject(uniqueName("missing"))).toBeNull();
    });

    it("replaces the project when the stored copy is the one the caller read", async () => {
      const id = uniqueName("p");
      const stored = project(id);
      await repo.putProject(stored);
      await repo.writeProject({ ...stored, title: "renamed" }, stored);
      expect((await repo.getProject(id))?.title).toBe("renamed");
    });

    it("refuses a project write when the stored copy changed since the read", async () => {
      const id = uniqueName("p");
      const original = project(id);
      await repo.putProject(original);
      const renamed = { ...original, title: "renamed" };
      await repo.writeProject(renamed, original);
      await expect(
        repo.writeProject({ ...original, title: "stale write" }, original),
      ).rejects.toBeInstanceOf(VersionConflictError);
      expect(await repo.getProject(id)).toEqual(renamed);
    });
  });

  describe("cue versions", () => {
    it("stores a cue and lists it under its project only", async () => {
      const pid = uniqueName("p");
      await repo.putCue(pid, cue("c1"));
      await repo.putCue(uniqueName("other"), cue("c9"));
      expect(await repo.listCues(pid)).toEqual([cue("c1")]);
    });

    it("writes a cue when the stored version is the one the caller read", async () => {
      const pid = uniqueName("p");
      await repo.putCue(pid, cue("c1"));
      await repo.writeCues(pid, [
        { cue: cue("c1", { status: "approved", version: 2 }), expectedVersion: 1 },
      ]);
      expect(await repo.listCues(pid)).toEqual([cue("c1", { status: "approved", version: 2 })]);
    });

    it("refuses a cue write with a stale version and leaves the cue unchanged", async () => {
      const pid = uniqueName("p");
      await repo.putCue(pid, cue("c1", { version: 2 }));
      await expect(
        repo.writeCues(pid, [
          { cue: cue("c1", { status: "rejected", version: 2 }), expectedVersion: 1 },
        ]),
      ).rejects.toBeInstanceOf(VersionConflictError);
      expect(await repo.listCues(pid)).toEqual([cue("c1", { version: 2 })]);
    });

    it("writes neither cue of a batch when one of them is stale", async () => {
      const pid = uniqueName("p");
      await repo.putCue(pid, cue("c1"));
      await repo.putCue(pid, cue("c2", { version: 4 }));
      await expect(
        repo.writeCues(pid, [
          { cue: cue("c1", { status: "approved", version: 2 }), expectedVersion: 1 },
          { cue: cue("c2", { status: "approved", version: 5 }), expectedVersion: 1 },
        ]),
      ).rejects.toBeInstanceOf(VersionConflictError);
      expect(await repo.listCues(pid)).toEqual([cue("c1"), cue("c2", { version: 4 })]);
    });
  });

  describe("timeline versions", () => {
    it("creates the timeline when the expected version is 0 and no timeline exists", async () => {
      const pid = uniqueName("p");
      await repo.writeTimeline(pid, { ...EMPTY_TIMELINE, version: 1 }, 0);
      expect((await repo.getTimeline(pid))?.version).toBe(1);
    });

    it("refuses a write expecting 0 once the timeline exists, and changes nothing", async () => {
      const pid = uniqueName("p");
      await repo.writeTimeline(pid, { ...EMPTY_TIMELINE, version: 1 }, 0);
      await expect(
        repo.writeTimeline(pid, { ...EMPTY_TIMELINE, version: 9 }, 0),
      ).rejects.toBeInstanceOf(VersionConflictError);
      expect((await repo.getTimeline(pid))?.version).toBe(1);
    });

    it("replaces the timeline when the expected version matches and stores the new version", async () => {
      const pid = uniqueName("p");
      await repo.writeTimeline(pid, { ...EMPTY_TIMELINE, version: 1 }, 0);
      await repo.writeTimeline(pid, { ...EMPTY_TIMELINE, version: 2 }, 1);
      expect((await repo.getTimeline(pid))?.version).toBe(2);
    });

    it("round-trips a timeline written with putTimeline", async () => {
      const pid = uniqueName("p");
      const timeline: Timeline = { ...EMPTY_TIMELINE, version: 5 };
      await repo.putTimeline(pid, timeline);
      expect(await repo.getTimeline(pid)).toEqual(timeline);
    });
  });

  describe("decisions", () => {
    it("refuses a second decision with the same id", async () => {
      const pid = uniqueName("p");
      await repo.appendDecision(pid, decision("d1", NOW));
      await expect(repo.appendDecision(pid, decision("d1", NOW))).rejects.toBeInstanceOf(
        DuplicateDecisionError,
      );
    });

    it("lists decisions by time, then by id", async () => {
      const pid = uniqueName("p");
      await repo.appendDecision(pid, decision("dz", "2026-11-13T10:00:00.000Z"));
      await repo.appendDecision(pid, decision("da", "2026-11-13T10:00:00.000Z"));
      await repo.appendDecision(pid, decision("dm", "2026-11-13T09:00:00.000Z"));
      expect((await repo.listDecisions(pid)).map((d) => d.id)).toEqual(["dm", "da", "dz"]);
    });
  });

  describe("analysis run claims", () => {
    it("claims a run on a project with no run, then refuses a second active claim", async () => {
      const pid = uniqueName("p");
      expect(await repo.claimRun(pid, run())).toBe(true);
      expect(await repo.claimRun(pid, run({ startedAt: "2026-11-13T10:05:00.000Z" }))).toBe(false);
      expect((await repo.getRun(pid))?.startedAt).toBe(NOW);
    });

    it("claims again once the stored run is inactive", async () => {
      const pid = uniqueName("p");
      await repo.putRun(pid, run({ active: false }));
      expect(await repo.claimRun(pid, run())).toBe(true);
    });
  });

  describe("counters", () => {
    it("allows slots up to the daily cap and refuses the next one", async () => {
      const day = uniqueName("day");
      expect(await repo.claimGenerationSlot(day, 2)).toBe(true);
      expect(await repo.claimGenerationSlot(day, 2)).toBe(true);
      expect(await repo.claimGenerationSlot(day, 2)).toBe(false);
    });

    it("refuses a counter with a limit of 0 and writes nothing", async () => {
      const key = uniqueName("counter");
      expect(await repo.claimCounter(key, 0)).toBe(false);
      const item = await client.send(
        new GetItemCommand({
          TableName: table,
          Key: { pk: { S: "COUNTER" }, sk: { S: key } },
        }),
      );
      expect(item.Item).toBeUndefined();
    });
  });

  describe("round trips", () => {
    it("stores flags and lists them for their project", async () => {
      const pid = uniqueName("p");
      await repo.appendFlag(pid, flag("f1", "c1"));
      await repo.appendFlag(pid, flag("f2", "c1"));
      expect((await repo.listFlags(pid)).map((f) => f.id).sort()).toEqual(["f1", "f2"]);
    });

    it("stores stage records and returns them for their project", async () => {
      const pid = uniqueName("p");
      await repo.putStage(stage(pid));
      await repo.putStage(stage(pid, { state: "failed" }));
      const stages = await repo.getStages(pid);
      expect(stages).toHaveLength(1);
      expect(stages[0]?.state).toBe("failed");
    });

    it("stores an idempotency record by scope and returns null for an unknown scope", async () => {
      const scope = uniqueName("scope");
      const record = { response: { ok: true }, expiresAt: NOW };
      await repo.putIdempotency(scope, record);
      expect(await repo.getIdempotency(scope)).toEqual(record);
      expect(await repo.getIdempotency(uniqueName("unknown"))).toBeNull();
    });

    it("stores a session by its hash and returns null for an unknown hash", async () => {
      const idHash = uniqueName("hash");
      const record = { idHash, class: "describer" as const, createdAt: NOW, expiresAt: NOW };
      await repo.putSession(record);
      expect(await repo.getSession(idHash)).toEqual(record);
      expect(await repo.getSession(uniqueName("unknown"))).toBeNull();
    });
  });

  describe("delete path", () => {
    it("removes a project and everything stored under it, and leaves other projects alone", async () => {
      const doomed = uniqueName("doomed");
      const kept = uniqueName("kept");
      await repo.putProject(project(doomed));
      await repo.putProject(project(kept));
      await repo.putCue(doomed, cue("c1"));
      await repo.appendDecision(doomed, decision("d1", NOW));
      await repo.appendFlag(doomed, flag("f1", "c1"));
      await repo.putStage(stage(doomed));
      await repo.claimRun(doomed, run());
      await repo.putTimeline(doomed, { ...EMPTY_TIMELINE, version: 1 });
      await repo.putCue(kept, cue("c1"));

      await repo.deleteProject(doomed);

      expect(await repo.getProject(doomed)).toBeNull();
      expect(await repo.listCues(doomed)).toEqual([]);
      expect(await repo.listDecisions(doomed)).toEqual([]);
      expect(await repo.listFlags(doomed)).toEqual([]);
      expect(await repo.getStages(doomed)).toEqual([]);
      expect(await repo.getRun(doomed)).toBeNull();
      expect(await repo.getTimeline(doomed)).toBeNull();
      expect(await repo.getProject(kept)).toEqual(project(kept));
      expect(await repo.listCues(kept)).toEqual([cue("c1")]);
    });

    it("does not throw when the same project is deleted twice", async () => {
      const id = uniqueName("p");
      await repo.putProject(project(id));
      await repo.deleteProject(id);
      await expect(repo.deleteProject(id)).resolves.toBeUndefined();
    });
  });

  describe("production factory", () => {
    it("builds a DynamoDB repository from DDB_TABLE that reaches the emulator", async () => {
      const id = uniqueName("factory");
      const prod = getRepository({ ...process.env, DDB_TABLE: table, AWS_REGION: "us-east-1" });
      await prod.putProject(project(id));
      expect(await prod.getProject(id)).toEqual(project(id));
    });
  });
});

// @vitest-environment node
import { PutItemCommand, type DynamoDBClient } from "@aws-sdk/client-dynamodb";
import type { Decision, Project } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import { getRepository } from "../lib/repository";
import { DynamoRepository } from "../lib/repository/dynamo";
import { MemoryRepository } from "../lib/repository/memory";
import { DuplicateDecisionError, VersionConflictError } from "../lib/repository/types";
import type { BoothRepository, StoredCue } from "../lib/repository/types";
import {
  SESSION_COOKIE,
  hashSessionToken,
  markDescriber,
  resolveSession,
  sessionCookie,
} from "../lib/session";
import { FakeDynamo } from "./support/fake-dynamo";

function project(id: string, overrides: Partial<Project> = {}): Project {
  return {
    id,
    title: `Clip ${id}`,
    videoKey: `videos/${id}.mp4`,
    durationMs: 60_000,
    state: "created",
    createdAt: "2026-11-13T10:00:00.000Z",
    ownerSessionId: "owner-a",
    ...overrides,
  };
}

function cue(id: string, shotId = "s1"): StoredCue {
  return {
    id,
    shotId,
    text: `Cue ${id}`,
    anchor: 1000,
    duration: 800,
    status: "draft",
    confidence: 0.9,
    version: 1,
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

const backends: Array<[string, () => BoothRepository]> = [
  ["MemoryRepository", () => new MemoryRepository()],
  [
    "DynamoRepository (fake client)",
    () => new DynamoRepository(new FakeDynamo() as unknown as DynamoDBClient, "test-table"),
  ],
];

describe.each(backends)("repository contract: %s", (_name, make) => {
  it("stores a project and returns null for an unknown id", async () => {
    const repo = make();
    await repo.putProject(project("p1"));
    expect(await repo.getProject("p1")).toEqual(project("p1"));
    expect(await repo.getProject("missing")).toBeNull();
  });

  it("returns a copy, so changing a read result does not change the store", async () => {
    const repo = make();
    await repo.putProject(project("p1"));
    const read = await repo.getProject("p1");
    if (read) read.title = "changed";
    expect((await repo.getProject("p1"))?.title).toBe("Clip p1");
  });

  it("lists every stored project", async () => {
    const repo = make();
    await repo.putProject(project("p1"));
    const published = project("p2");
    delete published.ownerSessionId;
    await repo.putProject(published);
    const ids = (await repo.listProjects()).map((p) => p.id).sort();
    expect(ids).toEqual(["p1", "p2"]);
  });

  it("replaces a cue with the same id and lists cues per project", async () => {
    const repo = make();
    await repo.putCue("p1", cue("c1"));
    await repo.putCue("p1", { ...cue("c1"), status: "approved" });
    await repo.putCue("p2", cue("c9"));
    const cues = await repo.listCues("p1");
    expect(cues).toHaveLength(1);
    expect(cues[0]?.status).toBe("approved");
    expect((await repo.listCues("p2")).map((c) => c.id)).toEqual(["c9"]);
  });

  it("writes a cue whose stored version is the one the caller read (REQ-STU-027)", async () => {
    const repo = make();
    await repo.putCue("p1", cue("c1"));
    await repo.writeCues("p1", [
      { cue: { ...cue("c1"), status: "approved", version: 2 }, expectedVersion: 1 },
    ]);
    const [stored] = await repo.listCues("p1");
    expect(stored).toMatchObject({ status: "approved", version: 2 });
  });

  it("refuses a cue write with an out-of-date version and changes nothing (REQ-STU-027)", async () => {
    const repo = make();
    await repo.putCue("p1", { ...cue("c1"), version: 3 });
    await expect(
      repo.writeCues("p1", [
        { cue: { ...cue("c1"), status: "rejected", version: 2 }, expectedVersion: 1 },
      ]),
    ).rejects.toBeInstanceOf(VersionConflictError);
    expect((await repo.listCues("p1"))[0]).toMatchObject({ status: "draft", version: 3 });
  });

  it("claims a run only when no run is active (REQ-STU-023)", async () => {
    const repo = make();
    const run = {
      active: true,
      cancelRequested: false,
      startedAt: "2026-11-13T10:00:00.000Z",
      updatedAt: "2026-11-13T10:00:00.000Z",
    };
    expect(await repo.claimRun("p1", run)).toBe(true);
    expect(await repo.claimRun("p1", { ...run, startedAt: "2026-11-13T10:05:00.000Z" })).toBe(
      false,
    );
    expect((await repo.getRun("p1"))?.startedAt).toBe("2026-11-13T10:00:00.000Z");
    await repo.putRun("p1", { ...run, active: false });
    expect(await repo.claimRun("p1", run)).toBe(true);
  });

  it("creates a timeline at version 0 and replaces it only at the version the caller read", async () => {
    const repo = make();
    const timeline = (version: number) => ({
      version,
      speech: [],
      readAloud: [],
      shots: [],
      corrections: [],
    });
    await repo.writeTimeline("p1", timeline(1), 0);
    await expect(repo.writeTimeline("p1", timeline(3), 0)).rejects.toBeInstanceOf(
      VersionConflictError,
    );
    await repo.writeTimeline("p1", timeline(2), 1);
    expect((await repo.getTimeline("p1"))?.version).toBe(2);
    await expect(repo.writeTimeline("p1", timeline(3), 1)).rejects.toBeInstanceOf(
      VersionConflictError,
    );
    expect((await repo.getTimeline("p1"))?.version).toBe(2);
  });

  it("writes a set of cues together or not at all", async () => {
    const repo = make();
    await repo.putCue("p1", cue("c1"));
    await repo.putCue("p1", { ...cue("c2"), version: 4 });
    await expect(
      repo.writeCues("p1", [
        { cue: { ...cue("c1"), status: "approved", version: 2 }, expectedVersion: 1 },
        { cue: { ...cue("c2"), status: "approved", version: 5 }, expectedVersion: 1 },
      ]),
    ).rejects.toBeInstanceOf(VersionConflictError);
    const cues = await repo.listCues("p1");
    expect(cues.find((c) => c.id === "c1")).toMatchObject({ status: "draft", version: 1 });
    expect(cues.find((c) => c.id === "c2")).toMatchObject({ status: "draft", version: 4 });
  });

  it("appends decisions and lists them in recorded order", async () => {
    const repo = make();
    await repo.appendDecision("p1", decision("d2", "2026-11-13T10:02:00.000Z"));
    await repo.appendDecision("p1", decision("d1", "2026-11-13T10:01:00.000Z"));
    expect((await repo.listDecisions("p1")).map((d) => d.id)).toEqual(["d1", "d2"]);
  });

  it("refuses a second decision with the same id and keeps the first", async () => {
    const repo = make();
    await repo.appendDecision("p1", decision("d1", "2026-11-13T10:01:00.000Z"));
    await expect(
      repo.appendDecision("p1", { ...decision("d1", "2026-11-13T10:09:00.000Z"), note: "changed" }),
    ).rejects.toBeInstanceOf(DuplicateDecisionError);
    const list = await repo.listDecisions("p1");
    expect(list).toHaveLength(1);
    expect(list[0]?.note).toBeUndefined();
  });

  it("deletes a project with its cues and decisions and leaves other projects alone", async () => {
    const repo = make();
    await repo.putProject(project("p1"));
    await repo.putProject(project("p2"));
    await repo.putCue("p1", cue("c1"));
    await repo.appendDecision("p1", decision("d1", "2026-11-13T10:01:00.000Z"));
    await repo.putCue("p2", cue("c2"));
    await repo.deleteProject("p1");
    expect(await repo.getProject("p1")).toBeNull();
    expect(await repo.listCues("p1")).toEqual([]);
    expect(await repo.listDecisions("p1")).toEqual([]);
    expect(await repo.getProject("p2")).not.toBeNull();
    expect((await repo.listCues("p2")).map((c) => c.id)).toEqual(["c2"]);
  });

  it("treats deleting a missing project as a no-op", async () => {
    const repo = make();
    await expect(repo.deleteProject("nothing")).resolves.toBeUndefined();
  });

  it("stores one run per project and one stage record per stage name", async () => {
    const repo = make();
    expect(await repo.getRun("p1")).toBeNull();
    const run = { active: true, cancelRequested: false, startedAt: "t1", updatedAt: "t1" };
    await repo.putRun("p1", run);
    await repo.putRun("p1", { ...run, cancelRequested: true });
    expect((await repo.getRun("p1"))?.cancelRequested).toBe(true);
    const stage = (state: "running" | "done"): StageRecord => ({
      projectId: "p1",
      stage: "shots",
      state,
      failedShots: [],
      updatedAt: "t2",
    });
    await repo.putStage(stage("running"));
    await repo.putStage(stage("done"));
    await repo.putStage({ ...stage("done"), stage: "probe" });
    const stages = await repo.getStages("p1");
    expect(stages.map((s) => `${s.stage}:${s.state}`).sort()).toEqual(["probe:done", "shots:done"]);
    expect(await repo.getStages("p2")).toEqual([]);
  });

  it("removes runs and stage records with the project", async () => {
    const repo = make();
    await repo.putRun("p1", {
      active: false,
      cancelRequested: false,
      startedAt: "t",
      updatedAt: "t",
    });
    await repo.putStage({
      projectId: "p1",
      stage: "probe",
      state: "done",
      failedShots: [],
      updatedAt: "t",
    });
    await repo.deleteProject("p1");
    expect(await repo.getRun("p1")).toBeNull();
    expect(await repo.getStages("p1")).toEqual([]);
  });

  it("counts up to a limit and refuses after it, for each counter name separately", async () => {
    const repo = make();
    expect(await repo.claimCounter("WRITE#s1#m1", 2)).toBe(true);
    expect(await repo.claimCounter("WRITE#s1#m1", 2)).toBe(true);
    expect(await repo.claimCounter("WRITE#s1#m1", 2)).toBe(false);
    expect(await repo.claimCounter("WRITE#s2#m1", 2)).toBe(true);
    expect(await repo.claimCounter("WRITE#s3#m1", 0)).toBe(false);
  });

  it("stores an idempotency record by scope and returns it unchanged", async () => {
    const repo = make();
    expect(await repo.getIdempotency("s1|c1|approve|k1")).toBeNull();
    const record = { response: { ok: 1 }, expiresAt: "2026-11-14T00:00:00.000Z" };
    await repo.putIdempotency("s1|c1|approve|k1", record);
    expect(await repo.getIdempotency("s1|c1|approve|k1")).toEqual(record);
  });

  it("stores and reads a session record by its hash", async () => {
    const repo = make();
    await repo.putSession({
      idHash: "h1",
      class: "visitor",
      createdAt: "2026-11-13T10:00:00.000Z",
      expiresAt: "2026-12-13T10:00:00.000Z",
    });
    expect((await repo.getSession("h1"))?.class).toBe("visitor");
    expect(await repo.getSession("h2")).toBeNull();
  });
});

describe("no route can change or remove a recorded decision", () => {
  it("the repository interface has no update or delete method for decisions", () => {
    for (const make of [
      () => new MemoryRepository(),
      () => new DynamoRepository(new FakeDynamo() as unknown as DynamoDBClient, "t"),
    ]) {
      const names = Object.getOwnPropertyNames(Object.getPrototypeOf(make()));
      const decisionWrites = names.filter(
        (n) => /decision/i.test(n) && /update|delete|put|replace/i.test(n),
      );
      expect(decisionWrites).toEqual([]);
    }
  });

  it("the Dynamo decision write is a create-only put", async () => {
    const repo = new DynamoRepository(new FakeDynamo() as unknown as DynamoDBClient, "t");
    await repo.appendDecision("p1", decision("d1", "2026-11-13T10:01:00.000Z"));
    await expect(
      repo.appendDecision("p1", decision("d1", "2026-11-13T10:02:00.000Z")),
    ).rejects.toBeInstanceOf(DuplicateDecisionError);
  });
});

describe("sessions", () => {
  const now = new Date("2026-11-13T10:00:00.000Z");

  it("creates a visitor session, sets a cookie and stores only the hash of the token", async () => {
    const repo = new MemoryRepository();
    const r = await resolveSession(new Request("http://localhost/"), repo, now);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.session.class).toBe("visitor");
    const token = r.value.newToken;
    expect(token).not.toBeNull();
    expect(r.value.session.id).toBe(hashSessionToken(token ?? ""));
    expect(r.value.session.id).not.toBe(token);
    expect(sessionCookie(token ?? "")).toContain("HttpOnly");
    expect(sessionCookie(token ?? "")).toContain("Secure");
    expect(sessionCookie(token ?? "")).toContain("SameSite=Lax");
    expect(sessionCookie(token ?? "")).toContain("Max-Age=2592000");
  });

  it("reuses the session for a valid cookie and sends no new cookie", async () => {
    const repo = new MemoryRepository();
    const first = await resolveSession(new Request("http://localhost/"), repo, now);
    if (!first.ok || !first.value.newToken) throw new Error("setup failed");
    const again = await resolveSession(
      new Request("http://localhost/", {
        headers: { cookie: `${SESSION_COOKIE}=${first.value.newToken}` },
      }),
      repo,
      now,
    );
    expect(again).toEqual({
      ok: true,
      value: {
        session: first.value.session,
        newToken: null,
        recordKey: hashSessionToken(first.value.newToken),
      },
    });
  });

  it("starts a new visitor session for a malformed cookie", async () => {
    const repo = new MemoryRepository();
    const r = await resolveSession(
      new Request("http://localhost/", { headers: { cookie: `${SESSION_COOKIE}=short` } }),
      repo,
      now,
    );
    expect(r.ok && r.value.newToken !== null).toBe(true);
  });

  it("starts a new visitor session when the stored session has expired", async () => {
    const repo = new MemoryRepository();
    const first = await resolveSession(new Request("http://localhost/"), repo, now);
    if (!first.ok || !first.value.newToken) throw new Error("setup failed");
    const later = new Date("2027-01-01T00:00:00.000Z");
    const r = await resolveSession(
      new Request("http://localhost/", {
        headers: { cookie: `${SESSION_COOKIE}=${first.value.newToken}` },
      }),
      repo,
      later,
    );
    expect(r.ok && r.value.session.id).not.toBe(first.ok ? first.value.session.id : "");
  });

  it("marks the same session as a describer without changing its id", async () => {
    const repo = new MemoryRepository();
    const first = await resolveSession(new Request("http://localhost/"), repo, now);
    if (!first.ok) throw new Error("setup failed");
    const upgraded = await markDescriber(repo, first.value.session);
    expect(upgraded).toMatchObject({
      ok: true,
      value: { id: first.value.session.id, class: "describer" },
    });
    const again = await resolveSession(
      new Request("http://localhost/", {
        headers: { cookie: `${SESSION_COOKIE}=${first.value.newToken ?? ""}` },
      }),
      repo,
      now,
    );
    expect(again.ok && again.value.session).toMatchObject({
      id: first.value.session.id,
      class: "describer",
    });
  });

  it("refuses to mark a session that the store does not know", async () => {
    const repo = new MemoryRepository();
    const r = await markDescriber(repo, { id: "unknown", class: "visitor" });
    expect(r.ok).toBe(false);
  });
});

// B-01 (booth gate): the Worker writes cues and the timeline with a top-level `version` equal to the
// version in the body (worker/src/repository.ts). These seeds use that shape, through the same put
// command the Worker sends, and the Booth's conditional writes must accept them.
describe("items the Worker writes (B-01)", () => {
  it("accepts a versioned cue and timeline write on Worker-written items", async () => {
    const fake = new FakeDynamo();
    const client = fake as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "test-table");
    await client.send(
      new PutItemCommand({
        TableName: "test-table",
        Item: {
          pk: { S: "PROJECT#p1" },
          sk: { S: "CUE#c1" },
          body: { S: JSON.stringify(cue("c1")) },
          version: { N: "1" },
        },
      }),
    );
    await client.send(
      new PutItemCommand({
        TableName: "test-table",
        Item: {
          pk: { S: "PROJECT#p1" },
          sk: { S: "TIMELINE" },
          body: {
            S: JSON.stringify({
              version: 1,
              speech: [],
              readAloud: [],
              shots: [],
              corrections: [],
            }),
          },
          version: { N: "1" },
        },
      }),
    );

    await repo.writeCues("p1", [
      { cue: { ...cue("c1"), status: "approved", version: 2 }, expectedVersion: 1 },
    ]);
    await repo.writeTimeline(
      "p1",
      { version: 2, speech: [], readAloud: [], shots: [], corrections: [] },
      1,
    );

    expect(await repo.listCues("p1")).toEqual([{ ...cue("c1"), status: "approved", version: 2 }]);
    expect((await repo.getTimeline("p1"))?.version).toBe(2);
  });
});

describe("RUN items written without a top-level active attribute (R-04)", () => {
  it("claims a run over an inactive RUN item that has no top-level active attribute", async () => {
    const fake = new FakeDynamo();
    const client = fake as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "test-table");
    // Written as the pre-branch putRun and the Worker's clearCancelRequested wrote it: body only.
    await client.send(
      new PutItemCommand({
        TableName: "test-table",
        Item: {
          pk: { S: "PROJECT#p1" },
          sk: { S: "RUN" },
          body: {
            S: JSON.stringify({
              active: false,
              cancelRequested: false,
              startedAt: "2026-11-13T10:00:00.000Z",
              updatedAt: "2026-11-13T10:00:00.000Z",
            }),
          },
        },
      }),
    );
    const run = {
      active: true,
      cancelRequested: false,
      startedAt: "2026-11-13T10:05:00.000Z",
      updatedAt: "2026-11-13T10:05:00.000Z",
    };

    expect(await repo.claimRun("p1", run)).toBe(true);
    expect(await repo.claimRun("p1", { ...run, startedAt: "2026-11-13T10:06:00.000Z" })).toBe(
      false,
    );
    expect((await repo.getRun("p1"))?.startedAt).toBe("2026-11-13T10:05:00.000Z");
  });
});

// VR-04 (review finding) and the production-only rule chosen by the owner: a missing DDB_TABLE
// throws in production, and outside production the in-memory store is used.
describe("getRepository without DDB_TABLE (VR-04)", () => {
  it("throws in production, so projects and decisions are never kept in memory", () => {
    expect(() => getRepository({ NODE_ENV: "production" })).toThrow(/DDB_TABLE is not set/);
  });

  it("treats a blank DDB_TABLE as missing in production", () => {
    expect(() => getRepository({ NODE_ENV: "production", DDB_TABLE: "   " })).toThrow(
      /DDB_TABLE is not set/,
    );
  });

  it("uses the in-memory store in development", () => {
    expect(getRepository({ NODE_ENV: "development" })).toBeInstanceOf(MemoryRepository);
  });
});

describe.each(backends)("commitTransition: %s (audit finding 3)", (_name, make) => {
  const scope = "s|c1|approve|k1";
  const record = { response: { ok: true }, expiresAt: "2026-11-14T10:00:00.000Z" };

  it("stores the cue, the decision and the idempotency record together", async () => {
    const repo = make();
    await repo.putCue("p1", cue("c1"));
    await repo.commitTransition("p1", {
      cues: [{ cue: { ...cue("c1"), status: "approved", version: 2 }, expectedVersion: 1 }],
      decisions: [decision("d1", "2026-11-13T10:00:00.000Z")],
      flags: [],
      idempotency: { scope, record },
    });
    expect((await repo.listCues("p1"))[0]?.status).toBe("approved");
    expect((await repo.listDecisions("p1")).map((d) => d.id)).toEqual(["d1"]);
    expect(await repo.getIdempotency(scope)).toEqual(record);
  });

  it("writes nothing when the decision id is already stored", async () => {
    const repo = make();
    await repo.putCue("p1", cue("c1"));
    await repo.appendDecision("p1", decision("d1", "2026-11-13T09:00:00.000Z"));
    await expect(
      repo.commitTransition("p1", {
        cues: [{ cue: { ...cue("c1"), status: "approved", version: 2 }, expectedVersion: 1 }],
        decisions: [decision("d1", "2026-11-13T10:00:00.000Z")],
        flags: [],
        idempotency: { scope, record },
      }),
    ).rejects.toBeInstanceOf(DuplicateDecisionError);
    expect((await repo.listCues("p1"))[0]?.version).toBe(1);
    expect(await repo.getIdempotency(scope)).toBeNull();
  });

  it("writes nothing when the cue version is stale", async () => {
    const repo = make();
    await repo.putCue("p1", cue("c1"));
    await expect(
      repo.commitTransition("p1", {
        cues: [{ cue: { ...cue("c1"), status: "approved", version: 3 }, expectedVersion: 2 }],
        decisions: [decision("d1", "2026-11-13T10:00:00.000Z")],
        flags: [],
        idempotency: { scope, record },
      }),
    ).rejects.toBeInstanceOf(VersionConflictError);
    expect(await repo.listDecisions("p1")).toEqual([]);
  });
});

describe("DynamoRepository expiry attribute (audit finding 9)", () => {
  const NOW = Date.parse("2026-11-16T12:00:00.000Z");
  const item = (fake: FakeDynamo, pk: string, sk: string) => fake.items.get(`${pk}\u0000${sk}`);
  const make = () => {
    const fake = new FakeDynamo();
    const repo = new DynamoRepository(fake as unknown as DynamoDBClient, "t", () => NOW);
    return { fake, repo };
  };

  it("stores a session with a ttl one hour after its own expiry", async () => {
    const { fake, repo } = make();
    await repo.putSession({
      idHash: "h1",
      class: "visitor",
      createdAt: "2026-11-16T12:00:00.000Z",
      expiresAt: "2026-12-16T12:00:00.000Z",
    });
    const expected = Date.parse("2026-12-16T12:00:00.000Z") / 1000 + 3600;
    expect(item(fake, "SESSION#h1", "META")?.ttl).toEqual({ N: String(expected) });
  });

  it("stores an idempotency record with a ttl, also inside a transition commit", async () => {
    const { fake, repo } = make();
    const record = { response: { ok: 1 }, expiresAt: "2026-11-17T12:00:00.000Z" };
    const expected = { N: String(Date.parse(record.expiresAt) / 1000 + 3600) };
    await repo.putIdempotency("scope-a", record);
    expect(item(fake, "IDEMPOTENCY", "scope-a")?.ttl).toEqual(expected);

    await repo.putCue("p1", cue("c1"));
    await repo.commitTransition("p1", {
      cues: [{ cue: { ...cue("c1"), status: "approved", version: 2 }, expectedVersion: 1 }],
      decisions: [decision("d1", "2026-11-16T12:00:00.000Z")],
      flags: [],
      idempotency: { scope: "scope-b", record },
    });
    expect(item(fake, "IDEMPOTENCY", "scope-b")?.ttl).toEqual(expected);
  });

  it("gives a counter a ttl two days out and keeps the first one on later claims", async () => {
    const fake = new FakeDynamo();
    let now = NOW;
    const repo = new DynamoRepository(fake as unknown as DynamoDBClient, "t", () => now);
    await repo.claimCounter("CAP#2026-11-16", 5);
    now += 60 * 60 * 1000;
    await repo.claimCounter("CAP#2026-11-16", 5);
    const stored = item(fake, "COUNTER", "CAP#2026-11-16");
    expect(stored?.count).toEqual({ N: "2" });
    expect(stored?.ttl).toEqual({ N: String(NOW / 1000 + 2 * 24 * 60 * 60) });
  });

  it("writes no ttl on project, cue or decision items", async () => {
    const { fake, repo } = make();
    await repo.putProject(project("p1"));
    await repo.putCue("p1", cue("c1"));
    await repo.appendDecision("p1", decision("d1", "2026-11-16T12:00:00.000Z"));
    for (const stored of fake.items.values()) expect(stored.ttl).toBeUndefined();
  });
});

describe("MemoryRepository idempotency cleanup (BUG-014)", () => {
  it("purges only the deleted project's scopes", async () => {
    const repo = new MemoryRepository();
    const record = { response: { ok: true }, expiresAt: "2026-11-14T00:00:00.000Z" };
    await repo.putIdempotency("s|p:deleted|c1|approve|k", record);
    await repo.putIdempotency("s|p:kept|c1|approve|k", record);
    await repo.deleteProject("deleted");
    expect(await repo.getIdempotency("s|p:deleted|c1|approve|k")).toBeNull();
    expect(await repo.getIdempotency("s|p:kept|c1|approve|k")).toEqual(record);
  });
});

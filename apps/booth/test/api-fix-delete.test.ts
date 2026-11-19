// @vitest-environment node
import {
  PutItemCommand,
  TransactWriteItemsCommand,
  type DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import type { Project } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import { DynamoRepository } from "../lib/repository/dynamo";
import { MemoryRepository } from "../lib/repository/memory";
import type { StoredCue } from "../lib/repository/types";
import { FakeDynamo } from "./support/fake-dynamo";

const PROJECT = "d".repeat(32);

function project(): Project {
  return {
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "created",
    createdAt: "2026-11-20T10:00:00.000Z",
    ownerSessionId: "owner",
  };
}

function cue(): StoredCue {
  return {
    id: "c1",
    shotId: "s1",
    text: "Cue c1",
    anchor: 1000,
    duration: 800,
    status: "draft",
    confidence: 0.9,
    version: 1,
  };
}

function stage(): StageRecord {
  return {
    projectId: PROJECT,
    stage: "drafts",
    state: "running",
    failedShots: [],
    updatedAt: "2026-11-20T10:00:00.000Z",
  };
}

describe("F16: deleteProject is paginated-safe and conditionally removes the project", () => {
  it("conditionally deletes the project and removes every queried child", async () => {
    const fake = new FakeDynamo();
    const sent: unknown[] = [];
    const client = {
      async send(command: unknown) {
        sent.push(command);
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "t");
    await repo.putProject(project());
    await repo.putCue(PROJECT, cue());
    await repo.putStage(stage());

    await repo.deleteProject(PROJECT);

    expect(await repo.getProject(PROJECT)).toBeNull();
    expect(await repo.listCues(PROJECT)).toEqual([]);
    expect(await repo.getStages(PROJECT)).toEqual([]);
    const projectDelete = sent
      .filter((c): c is TransactWriteItemsCommand => c instanceof TransactWriteItemsCommand)
      .flatMap((c) => c.input.TransactItems ?? [])
      .find(
        (item) => item.Delete && (item.Delete.Key as { sk?: { S?: string } })?.sk?.S === PROJECT,
      )?.Delete;
    expect(projectDelete?.ConditionExpression).toBe("#body = :seen");
  });

  it("re-queries and removes a child written after the first sweep", async () => {
    const fake = new FakeDynamo();
    let late = false;
    const client = {
      async send(command: unknown) {
        if (command instanceof TransactWriteItemsCommand && !late) {
          late = true;
          await fake.send(
            new PutItemCommand({
              TableName: "t",
              Item: {
                pk: { S: `PROJECT#${PROJECT}` },
                sk: { S: "STAGE#probe" },
                body: { S: JSON.stringify({ ...stage(), stage: "probe" }) },
              },
            }),
          );
        }
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "t");
    await repo.putProject(project());
    await repo.putCue(PROJECT, cue());

    await repo.deleteProject(PROJECT);

    expect(await repo.getStages(PROJECT)).toEqual([]);
    expect(await repo.getProject(PROJECT)).toBeNull();
  });

  it("memory repository still removes all children and treats a missing project as a no-op", async () => {
    const repo = new MemoryRepository();
    await repo.putProject(project());
    await repo.putCue(PROJECT, cue());
    await repo.putStage(stage());
    await repo.deleteProject(PROJECT);
    expect(await repo.getProject(PROJECT)).toBeNull();
    expect(await repo.listCues(PROJECT)).toEqual([]);
    expect(await repo.getStages(PROJECT)).toEqual([]);
    await expect(repo.deleteProject("missing")).resolves.toBeUndefined();
  });
});

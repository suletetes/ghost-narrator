// @vitest-environment node
import {
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  TransactWriteItemsCommand,
  TransactionCanceledException,
  type DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import type { Project } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import { DynamoRepository } from "../lib/repository/dynamo";
import { FakeDynamo } from "./support/fake-dynamo";

const PROJECT = "d".repeat(32);
const PARTITION = `PROJECT#${PROJECT}`;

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

function cue(id: string) {
  return {
    id,
    shotId: "s1",
    text: `Cue ${id}`,
    anchor: 1000,
    duration: 800,
    status: "draft" as const,
    confidence: 0.9,
    version: 1,
  };
}

function stage(name: StageRecord["stage"]): StageRecord {
  return {
    projectId: PROJECT,
    stage: name,
    state: "running",
    failedShots: [],
    updatedAt: "2026-11-20T10:00:00.000Z",
  };
}

function projectDeleteOf(command: TransactWriteItemsCommand) {
  return (command.input.TransactItems ?? []).find(
    (t) => t.Delete && (t.Delete.Key as { sk?: { S?: string } })?.sk?.S === PROJECT,
  )?.Delete;
}

describe("F16: transactional project delete", () => {
  it("deletes a project with more than 25 children in batches of at most 25 deletes", async () => {
    const fake = new FakeDynamo();
    const transactions: TransactWriteItemsCommand[] = [];
    const individualDeletes: DeleteItemCommand[] = [];
    const client = {
      async send(command: unknown) {
        if (command instanceof TransactWriteItemsCommand) transactions.push(command);
        if (command instanceof DeleteItemCommand) individualDeletes.push(command);
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "t");
    await repo.putProject(project());
    for (let i = 0; i < 30; i++) await repo.putCue(PROJECT, cue(`c${i}`));

    await repo.deleteProject(PROJECT);

    expect(await repo.getProject(PROJECT)).toBeNull();
    expect(await repo.listCues(PROJECT)).toEqual([]);
    expect(individualDeletes).toEqual([]);
    expect(transactions.length).toBeGreaterThan(1);
    for (const tx of transactions) {
      expect(tx.input.TransactItems?.length).toBeLessThanOrEqual(25);
      expect(tx.input.TransactItems?.every((t) => t.Delete !== undefined)).toBe(true);
    }
    expect(transactions[0]?.input.TransactItems).toHaveLength(25);
    const last = transactions[transactions.length - 1];
    const projectDelete = last && projectDeleteOf(last);
    expect(projectDelete?.ConditionExpression).toBe("#body = :seen");
    expect(projectDelete?.ExpressionAttributeValues?.[":seen"]?.S).toBe(JSON.stringify(project()));
  });

  it("removes a stage written by a worker between sweeps", async () => {
    const fake = new FakeDynamo();
    let wroteLateStage = false;
    const client = {
      async send(command: unknown) {
        const result = await fake.send(command);
        if (command instanceof TransactWriteItemsCommand && !wroteLateStage) {
          wroteLateStage = true;
          await fake.send(
            new PutItemCommand({
              TableName: "t",
              Item: {
                pk: { S: PARTITION },
                sk: { S: "STAGE#probe" },
                body: { S: JSON.stringify(stage("probe")) },
              },
            }),
          );
        }
        return result;
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "t");
    await repo.putProject(project());
    await repo.putCue(PROJECT, cue("c1"));

    await repo.deleteProject(PROJECT);

    expect(wroteLateStage).toBe(true);
    expect(await repo.getStages(PROJECT)).toEqual([]);
    expect(await repo.getProject(PROJECT)).toBeNull();
    expect(await repo.listCues(PROJECT)).toEqual([]);
  });

  it("keeps the conditional project delete: a project changed mid-delete cancels the whole transaction", async () => {
    const fake = new FakeDynamo();
    let mutated = false;
    const cancellations: TransactionCanceledException[] = [];
    const seenBodies: Array<string | undefined> = [];
    const client = {
      async send(command: unknown) {
        if (command instanceof TransactWriteItemsCommand) {
          const projectDelete = projectDeleteOf(command);
          if (projectDelete !== undefined) {
            seenBodies.push(projectDelete.ExpressionAttributeValues?.[":seen"]?.S);
            if (!mutated) {
              mutated = true;
              const key = `PROJECTS\u0000${PROJECT}`;
              const stored = fake.items.get(key);
              if (stored !== undefined) {
                fake.items.set(key, {
                  ...stored,
                  body: { S: JSON.stringify({ ...project(), title: "Worker edit" }) },
                });
              }
            }
          }
        }
        try {
          return await fake.send(command);
        } catch (error) {
          if (error instanceof TransactionCanceledException) cancellations.push(error);
          throw error;
        }
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "t");
    await repo.putProject(project());
    await repo.putCue(PROJECT, cue("c1"));

    await repo.deleteProject(PROJECT);

    expect(mutated).toBe(true);
    expect(seenBodies[0]).toBe(JSON.stringify(project()));
    expect(
      cancellations.some((c) =>
        c.CancellationReasons?.some((r) => r.Code === "ConditionalCheckFailed"),
      ),
    ).toBe(true);
    expect(seenBodies[seenBodies.length - 1]).toBe(
      JSON.stringify({ ...project(), title: "Worker edit" }),
    );
    expect(await repo.getProject(PROJECT)).toBeNull();
    expect(await repo.listCues(PROJECT)).toEqual([]);
  });

  it("treats a missing project as a no-op without sending a delete", async () => {
    const fake = new FakeDynamo();
    const reads: GetItemCommand[] = [];
    const writes: TransactWriteItemsCommand[] = [];
    const client = {
      async send(command: unknown) {
        if (command instanceof GetItemCommand) reads.push(command);
        if (command instanceof TransactWriteItemsCommand) writes.push(command);
        return fake.send(command);
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "t");

    await expect(repo.deleteProject("missing")).resolves.toBeUndefined();
    expect(reads.length).toBeGreaterThan(0);
    expect(writes).toEqual([]);
  });
});

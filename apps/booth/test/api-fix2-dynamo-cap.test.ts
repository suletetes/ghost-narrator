// @vitest-environment node
import type { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  CreateTableCommand,
  DeleteTableCommand,
  TransactWriteItemsCommand,
} from "@aws-sdk/client-dynamodb";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DynamoRepository } from "../lib/repository/dynamo";
import {
  assertLocalEmulator,
  dynamoTestClient,
  emulatorEndpoint,
  isMissingResource,
  uniqueName,
} from "./support/emulator";

const endpoint = emulatorEndpoint();

describe("DynamoDB generation cap at zero (audit finding 1)", () => {
  it("fails closed before sending any transaction when the global cap is 0", async () => {
    const send = vi.fn().mockResolvedValue({});
    const repo = new DynamoRepository({ send } as unknown as DynamoDBClient, "table");
    // A secondary cap makes this take the multi-counter transaction path, where the first
    // `attribute_not_exists(#n) OR #n < :cap` update used to open the gate on cap 0.
    expect(
      await repo.claimGenerationSlot("2026-11-21", 0, { sessionId: "s1", sessionCap: 5 }),
    ).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("fails closed before sending any transaction when a secondary cap is 0", async () => {
    const send = vi.fn().mockResolvedValue({});
    const repo = new DynamoRepository({ send } as unknown as DynamoDBClient, "table");
    expect(
      await repo.claimGenerationSlot("2026-11-21", 5, { sessionId: "s1", sessionCap: 0 }),
    ).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("still sends one transaction for a positive global and secondary cap", async () => {
    const send = vi.fn().mockResolvedValue({});
    const repo = new DynamoRepository({ send } as unknown as DynamoDBClient, "table");
    expect(
      await repo.claimGenerationSlot("2026-11-21", 5, { sessionId: "s1", sessionCap: 2 }),
    ).toBe(true);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0]).toBeInstanceOf(TransactWriteItemsCommand);
  });
});

describe.skipIf(endpoint === undefined)("DynamoDB emulator: cap at zero (audit finding 1)", () => {
  const table = uniqueName("booth-cap-test");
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

  it("refuses cap 0 with a secondary cap and writes no counter", async () => {
    const day = uniqueName("day");
    expect(await repo.claimGenerationSlot(day, 0, { sessionId: "session-a", sessionCap: 3 })).toBe(
      false,
    );
    // A later positive claim on the same day must still see a fresh global counter: the failed
    // zero-cap call must not have created one.
    expect(await repo.claimGenerationSlot(day, 1)).toBe(true);
    expect(await repo.claimGenerationSlot(day, 1)).toBe(false);
  });

  it("refuses a zero secondary cap without consuming the global slot", async () => {
    const day = uniqueName("day");
    expect(await repo.claimGenerationSlot(day, 3, { sessionId: "session-b", sessionCap: 0 })).toBe(
      false,
    );
    expect(await repo.claimGenerationSlot(day, 1)).toBe(true);
  });
});

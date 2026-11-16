import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoRepository } from "./dynamo";
import { MemoryRepository } from "./memory";
import { mockEnabled, startSeedMock } from "../mock";
import type { BoothRepository } from "./types";

let shared: BoothRepository | null = null;

/**
 * The repository for this server process. DynamoDB when `DDB_TABLE` is set. Without it, an
 * in-memory store is used outside production, for local development and tests. In production
 * (`NODE_ENV=production`) a missing `DDB_TABLE` throws, because a serverless host does not keep
 * memory between requests and projects, decisions and audit records would be lost.
 */
export function getRepository(env: NodeJS.ProcessEnv = process.env): BoothRepository {
  const table = env.DDB_TABLE?.trim();
  if (!table && !mockEnabled(env) && env.NODE_ENV === "production") {
    throw new Error(
      "DDB_TABLE is not set. Production needs the DynamoDB table name; the in-memory store is for local development and tests only.",
    );
  }
  if (shared) return shared;
  if (mockEnabled(env)) {
    const memory = new MemoryRepository();
    startSeedMock(memory);
    shared = memory;
    return shared;
  }
  shared = table
    ? new DynamoRepository(
        new DynamoDBClient(env.AWS_REGION ? { region: env.AWS_REGION } : {}),
        table,
      )
    : new MemoryRepository();
  return shared;
}

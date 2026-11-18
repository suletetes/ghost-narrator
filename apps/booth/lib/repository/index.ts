import { awsClientConfig } from "../aws";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoRepository } from "./dynamo";
import { MemoryRepository } from "./memory";
import { mockEnabled, startSeedE2E, startSeedMock } from "../mock";
import { e2eEnabled } from "../e2e";
import type { BoothRepository } from "./types";

let shared: BoothRepository | null = null;

/**
 * The repository for this server process. DynamoDB when `DDB_TABLE` is set. Without it, an
 * in-memory store is used only when NODE_ENV is development or test. Anywhere else a missing
 * `DDB_TABLE` throws, because a serverless host does not keep
 * memory between requests and projects, decisions and audit records would be lost.
 */
export function getRepository(env: NodeJS.ProcessEnv = process.env): BoothRepository {
  if (e2eEnabled(env)) {
    if (shared) return shared;
    const memory = new MemoryRepository();
    startSeedE2E(memory);
    shared = memory;
    return shared;
  }
  const table = env.DDB_TABLE?.trim();
  // The in-memory store is allowed only in development and tests. An unset NODE_ENV is not one of
  // them, so a host that forgets it fails loudly instead of losing data per instance.
  const localOnly = env.NODE_ENV === "development" || env.NODE_ENV === "test";
  if (!table && !mockEnabled(env) && !localOnly) {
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
    ? new DynamoRepository(new DynamoDBClient(awsClientConfig(env)), table)
    : new MemoryRepository();
  return shared;
}

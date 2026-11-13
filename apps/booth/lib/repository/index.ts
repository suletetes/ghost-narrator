import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoRepository } from "./dynamo";
import { MemoryRepository } from "./memory";
import type { BoothRepository } from "./types";

let shared: BoothRepository | null = null;

/**
 * The repository for this server process. DynamoDB when `DDB_TABLE` is set (production). Without
 * it, an in-memory store is used for local development only. A serverless host does not keep
 * memory between requests, so a deployment must set `DDB_TABLE`.
 */
export function getRepository(env: NodeJS.ProcessEnv = process.env): BoothRepository {
  if (shared) return shared;
  const table = env.DDB_TABLE?.trim();
  shared = table
    ? new DynamoRepository(
        new DynamoDBClient(env.AWS_REGION ? { region: env.AWS_REGION } : {}),
        table,
      )
    : new MemoryRepository();
  return shared;
}

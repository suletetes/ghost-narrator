import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client } from "@aws-sdk/client-s3";

/**
 * The local AWS emulator (Moto) endpoint, from `AWS_ENDPOINT_URL`. Undefined when the variable is
 * unset or empty. The emulator tests skip in that case, so `npm test` needs no server.
 */
export function emulatorEndpoint(): string | undefined {
  const endpoint = process.env.AWS_ENDPOINT_URL?.trim();
  return endpoint ? endpoint : undefined;
}

/**
 * Refuses to run the emulator tests against anything but the IP address 127.0.0.1 with the dummy
 * key. A run that points at real AWS fails here before any request is sent. The host must be an IP
 * address because the SDK uses path-style S3 addressing only for IP hosts, and `getStorage` does not
 * set `forcePathStyle` itself. `localhost` would switch it to bucket-subdomain addressing.
 *
 * It also clears the profile and session token from this test process, so the SDK cannot pick up a
 * real credential chain ahead of the dummy keys. The returned function restores those values. Call
 * it in `afterAll`.
 */
export function assertLocalEmulator(endpoint: string): () => void {
  const host = new URL(endpoint).hostname;
  if (host !== "127.0.0.1") {
    throw new Error(`Emulator tests refuse to run against ${host}. Use 127.0.0.1.`);
  }
  if (process.env.AWS_ACCESS_KEY_ID !== "test" || process.env.AWS_SECRET_ACCESS_KEY !== "test") {
    throw new Error(
      "Emulator tests need AWS_ACCESS_KEY_ID=test and AWS_SECRET_ACCESS_KEY=test. Use dummy credentials only.",
    );
  }
  const saved = {
    AWS_PROFILE: process.env.AWS_PROFILE,
    AWS_SESSION_TOKEN: process.env.AWS_SESSION_TOKEN,
  };
  delete process.env.AWS_PROFILE;
  delete process.env.AWS_SESSION_TOKEN;
  return () => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
}

const DUMMY_CREDENTIALS = { accessKeyId: "test", secretAccessKey: "test" };

/** An S3 client for the emulator. Path-style, because the endpoint is an address, not a bucket host. */
export function s3TestClient(endpoint: string): S3Client {
  return new S3Client({
    endpoint,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: DUMMY_CREDENTIALS,
  });
}

/** A DynamoDB client for the emulator. */
export function dynamoTestClient(endpoint: string): DynamoDBClient {
  return new DynamoDBClient({
    endpoint,
    region: "us-east-1",
    credentials: DUMMY_CREDENTIALS,
  });
}

/**
 * True when an AWS error means the bucket or table was never created, or is already gone. Teardown
 * uses it to ignore the case where setup failed before creating the resource.
 */
export function isMissingResource(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name;
  return name === "NoSuchBucket" || name === "NotFound" || name === "ResourceNotFoundException";
}

/** A short unique name for a bucket or table, so runs do not collide. */
export function uniqueName(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

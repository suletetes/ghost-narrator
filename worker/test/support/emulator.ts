import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client } from "@aws-sdk/client-s3";
import { PollyClient } from "@aws-sdk/client-polly";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { NodeHttpHandler } from "@smithy/node-http-handler";

/** The Moto endpoint from `AWS_ENDPOINT_URL`. Undefined when the variable is unset or empty. */
export function emulatorEndpoint(): string | undefined {
  const endpoint = process.env.AWS_ENDPOINT_URL?.trim();
  return endpoint ? endpoint : undefined;
}

/**
 * The endpoint of `scripts/moto-test-server.py`, which adds Converse, presign expiry and a
 * no-Docker Lambda reply. Undefined when the extended server is not running.
 */
export function extendedEndpoint(): string | undefined {
  const endpoint = process.env.AWS_EXTENDED_ENDPOINT_URL?.trim();
  return endpoint ? endpoint : undefined;
}

/**
 * Refuses to run against anything but 127.0.0.1 with dummy keys, so a test cannot reach real AWS.
 * The host must be an IP address or the SDK switches S3 to bucket-subdomain addressing. It also
 * clears the profile and session token for this process; the returned function restores them.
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

/** A short unique name for a bucket or table, so runs do not collide. */
export function uniqueName(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

/** True when an AWS error means a resource was never created or is already gone. */
export function isMissingResource(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name;
  return name === "NoSuchBucket" || name === "NotFound" || name === "ResourceNotFoundException";
}

const DUMMY_CREDENTIALS = { accessKeyId: "test", secretAccessKey: "test" };
const REGION = "us-east-1";

/** A DynamoDB client for the emulator. */
export function dynamoTestClient(endpoint: string): DynamoDBClient {
  return new DynamoDBClient({ endpoint, region: REGION, credentials: DUMMY_CREDENTIALS });
}

/** An S3 client for the emulator. Path style, because the endpoint is an address. */
export function s3TestClient(endpoint: string): S3Client {
  return new S3Client({
    endpoint,
    region: REGION,
    forcePathStyle: true,
    credentials: DUMMY_CREDENTIALS,
  });
}

/**
 * Polly and Bedrock Runtime advertise HTTP/2 in the SDK endpoint rules. Moto serves HTTP/1.1 only,
 * so these clients need an explicit HTTP/1.1 handler or the SDK fails with ERR_HTTP2_ERROR. This is
 * an emulator-only concern. Production clients keep the SDK default.
 */
function http1Handler(): NodeHttpHandler {
  return new NodeHttpHandler();
}

/** A Polly client that reaches the emulator over HTTP/1.1. */
export function pollyTestClient(endpoint: string): PollyClient {
  return new PollyClient({
    endpoint,
    region: REGION,
    credentials: DUMMY_CREDENTIALS,
    requestHandler: http1Handler(),
  });
}

/** A Bedrock Runtime client that reaches the emulator over HTTP/1.1. */
export function bedrockTestClient(endpoint: string): BedrockRuntimeClient {
  return new BedrockRuntimeClient({
    endpoint,
    region: REGION,
    credentials: DUMMY_CREDENTIALS,
    requestHandler: http1Handler(),
  });
}

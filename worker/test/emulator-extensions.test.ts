// @vitest-environment node
import {
  CreateBucketCommand,
  DeleteBucketCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { CreateFunctionCommand, DeleteFunctionCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { s3Storage } from "../../apps/booth/lib/storage";
import { lambdaCaller } from "../../apps/booth/lib/worker";
import { converseClientFrom } from "../src/drafter/bedrock";
import {
  assertLocalEmulator,
  extendedEndpoint,
  isMissingResource,
  uniqueName,
} from "./support/emulator";

// These three paths need `scripts/moto-test-server.py`: stock Moto has no Bedrock Converse, no
// presign expiry and no usable Docker Lambda runtime. Without the endpoint every test is skipped.
const endpoint = extendedEndpoint();
const ep = endpoint ?? "";
const REGION = "us-east-1";
const CREDENTIALS = { accessKeyId: "test", secretAccessKey: "test" };
const ROLE = "arn:aws:iam::123456789012:role/moto-lambda-role";

// A minimal valid zip with index.js. The no-Docker Lambda backend does not execute it.
const HANDLER_ZIP = Buffer.from(
  "UEsDBBQAAAAAAJOtcV1rU8RcTwAAAE8AAAAIAAAAaW5kZXguanNleHBvcnRzLmhhbmRsZXIgPSBhc3luYyAoZSkgPT4gKHsgc3RhdHVzQ29kZTogMjAwLCBib2R5OiBKU09OLnN0cmluZ2lmeShlKSB9KTsKUEsBAhQAFAAAAAAAk61xXWtTxFxPAAAATwAAAAgAAAAAAAAAAAAAAIABAAAAAGluZGV4LmpzUEsFBgAAAAABAAEANgAAAHUAAAAAAA==",
  "base64",
);

describe.skipIf(endpoint === undefined)("Extended Moto paths", () => {
  let restoreEnv = () => {};
  let s3: S3Client;
  let lambda: LambdaClient;
  let bedrock: BedrockRuntimeClient;
  let bucket: string;
  let functionName: string;

  beforeAll(async () => {
    restoreEnv = assertLocalEmulator(endpoint ?? "");
    const http1 = new NodeHttpHandler();
    s3 = new S3Client({
      endpoint: ep,
      region: REGION,
      credentials: CREDENTIALS,
      forcePathStyle: true,
    });
    lambda = new LambdaClient({ endpoint: ep, region: REGION, credentials: CREDENTIALS });
    bedrock = new BedrockRuntimeClient({
      endpoint: ep,
      region: REGION,
      credentials: CREDENTIALS,
      requestHandler: http1,
    });
    bucket = uniqueName("ext-bucket");
    functionName = uniqueName("ext-fn");
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: "k.txt", Body: "hello" }));
    await lambda.send(
      new CreateFunctionCommand({
        FunctionName: functionName,
        Runtime: "nodejs22.x",
        Role: ROLE,
        Handler: "index.handler",
        Code: { ZipFile: HANDLER_ZIP },
      }),
    );
  });

  afterAll(async () => {
    if (lambda) {
      try {
        await lambda.send(new DeleteFunctionCommand({ FunctionName: functionName }));
      } catch (err) {
        if (!isMissingResource(err)) throw err;
      } finally {
        lambda.destroy();
      }
    }
    if (s3) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: "k.txt" }));
        await s3.send(new DeleteBucketCommand({ Bucket: bucket }));
      } catch (err) {
        if (!isMissingResource(err)) throw err;
      } finally {
        s3.destroy();
      }
    }
    bedrock?.destroy();
    restoreEnv();
  });

  it("drives Bedrock Converse over HTTP through the worker adapter", async () => {
    const client = converseClientFrom(bedrock);
    const text = await client.converse(
      {
        modelId: "anthropic.claude-3-haiku-20240307-v1:0",
        messages: [{ role: "user", content: [{ text: "ping from the extension suite" }] }],
        inferenceConfig: { maxTokens: 16, temperature: 0 },
      },
      { signal: AbortSignal.timeout(10_000) },
    );
    expect(text).toBe("ping from the extension suite");
  });

  it("invokes the Lambda through the Booth caller and parses the reply", async () => {
    const caller = lambdaCaller(lambda, functionName, 10_000);
    const result = await caller.call({ hello: "world" });
    expect(result).toEqual({ ok: true, value: { hello: "world" } });
  });

  it("serves a fresh presigned download and rejects the same link after expiry", async () => {
    const storage = s3Storage(s3, bucket);
    const url = await storage.presignDownload("k.txt", 1);
    const fresh = await fetch(url);
    expect(fresh.status).toBe(200);
    expect(await fresh.text()).toBe("hello");

    await new Promise((resolve) => setTimeout(resolve, 2_200));
    const stale = await fetch(url);
    expect(stale.status).toBe(403);
  }, 30_000);
});

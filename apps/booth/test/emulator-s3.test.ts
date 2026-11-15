// @vitest-environment node
import {
  CreateBucketCommand,
  DeleteBucketCommand,
  GetObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getStorage, s3Storage, type ObjectStorage } from "../lib/storage";
import {
  assertLocalEmulator,
  emulatorEndpoint,
  isMissingResource,
  s3TestClient,
  uniqueName,
} from "./support/emulator";

// Runs only when AWS_ENDPOINT_URL points at a local Moto server on 127.0.0.1. Without it, every test
// is skipped. Use the IP address, not localhost: the factory test relies on path-style addressing,
// which the SDK picks only for IP hosts.
const endpoint = emulatorEndpoint();

describe.skipIf(endpoint === undefined)("S3 emulator", () => {
  const bucket = uniqueName("booth-test");
  let client: ReturnType<typeof s3TestClient>;
  let storage: ObjectStorage;
  let restoreEnv: () => void = () => {};

  beforeAll(async () => {
    restoreEnv = assertLocalEmulator(endpoint ?? "");
    client = s3TestClient(endpoint ?? "");
    storage = s3Storage(client, bucket);
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  });

  afterAll(async () => {
    restoreEnv();
    if (!client) return;
    try {
      await storage.deletePrefix("");
      await client.send(new DeleteBucketCommand({ Bucket: bucket }));
    } catch (err) {
      if (!isMissingResource(err)) throw err;
    } finally {
      client.destroy();
    }
  });

  it("reports an object as present after a put and absent when the key was never written", async () => {
    await storage.putText("exists/one.txt", "hello", "text/plain");
    expect(await storage.exists("exists/one.txt")).toBe(true);
    expect(await storage.exists("exists/never-written.txt")).toBe(false);
  });

  it("reads back the body and content type of a put object", async () => {
    await storage.putText("get/cue.vtt", "WEBVTT\n\n", "text/vtt");
    const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: "get/cue.vtt" }));
    expect(await out.Body?.transformToString()).toBe("WEBVTT\n\n");
    expect(out.ContentType).toBe("text/vtt");
  });

  it("serves an object through a presigned download link", async () => {
    await storage.putText("download/clip.txt", "signed body", "text/plain");
    const url = await storage.presignDownload("download/clip.txt", 300);
    const res = await fetch(url);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("signed body");
  });

  it("accepts an upload made through a presigned upload link", async () => {
    const body = Buffer.from("uploaded bytes");
    const url = await storage.presignUpload({
      key: "upload/source.mp4",
      contentType: "video/mp4",
      sizeBytes: body.length,
      expiresInSeconds: 300,
    });
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4" },
      body,
    });
    expect(res.ok).toBe(true);
    expect(await storage.exists("upload/source.mp4")).toBe(true);
  });

  it("deletes only the keys under the given prefix", async () => {
    await storage.putText("projects/p1/a.txt", "a", "text/plain");
    await storage.putText("projects/p1/b.txt", "b", "text/plain");
    await storage.putText("projects/p2/a.txt", "keep", "text/plain");
    await storage.deletePrefix("projects/p1/");
    expect(await storage.exists("projects/p1/a.txt")).toBe(false);
    expect(await storage.exists("projects/p1/b.txt")).toBe(false);
    expect(await storage.exists("projects/p2/a.txt")).toBe(true);
  });

  it("resolves when the prefix has no keys", async () => {
    await expect(storage.deletePrefix("empty/none/")).resolves.toBeUndefined();
  });

  it("deletes every key across more than one listing page", async () => {
    const total = 1001;
    const keys = Array.from({ length: total }, (_, i) => `bulk/${String(i).padStart(4, "0")}.txt`);
    for (let start = 0; start < keys.length; start += 100) {
      await Promise.all(
        keys.slice(start, start + 100).map((key) => storage.putText(key, "x", "text/plain")),
      );
    }
    await storage.deletePrefix("bulk/");
    const left = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: "bulk/" }));
    expect(left.KeyCount ?? 0).toBe(0);
  }, 120_000);

  it("works through the production getStorage factory, which reads AWS_ENDPOINT_URL", async () => {
    const prod = getStorage({ ...process.env, S3_BUCKET: bucket, AWS_REGION: "us-east-1" });
    await prod.putText("prod/check.txt", "from getStorage", "text/plain");
    expect(await prod.exists("prod/check.txt")).toBe(true);
  });
});

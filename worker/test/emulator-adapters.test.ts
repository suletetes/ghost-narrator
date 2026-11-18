// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CreateTableCommand,
  DeleteTableCommand,
  PutItemCommand,
  type DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import {
  CreateBucketCommand,
  DeleteBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  type S3Client,
} from "@aws-sdk/client-s3";
import { ConverseCommand, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { DescribeVoicesCommand, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { DynamoRepository } from "../../apps/booth/lib/repository/dynamo";
import type { Project } from "../../core/src/index";
import type { ProjectPatch } from "../src/handler";
import { DynamoAnalysisRepository, DynamoBoothPublisher } from "../src/repository";
import { createS3ObjectStore, type ObjectStore } from "../src/store";
import {
  assertLocalEmulator,
  bedrockTestClient,
  dynamoTestClient,
  emulatorEndpoint,
  isMissingResource,
  pollyTestClient,
  s3TestClient,
  uniqueName,
} from "./support/emulator";

// Runs only when AWS_ENDPOINT_URL points at a local Moto server on 127.0.0.1. Without it every test
// is skipped, so the normal test run needs no server. Use the IP, not localhost: the SDK picks
// path-style S3 addressing only for IP hosts.
const endpoint = emulatorEndpoint();
const NOW = "2026-11-17T10:00:00.000Z";

function project(id: string): Project {
  return {
    id,
    title: `Clip ${id}`,
    videoKey: `videos/${id}.mp4`,
    durationMs: 60_000,
    state: "created",
    createdAt: NOW,
    ownerSessionId: "owner-a",
  };
}

function cue(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    shotId: "s1",
    text: `Cue ${id}`,
    anchor: 1000,
    duration: 800,
    status: "draft",
    confidence: 0.9,
    version: 1,
    source: "shot",
    ...overrides,
  };
}

function timeline(version: number) {
  return {
    version,
    speech: [],
    readAloud: [],
    shots: [{ id: "s1", startMs: 0, endMs: 1000 }],
    corrections: [],
  };
}

describe.skipIf(endpoint === undefined)("Worker AWS adapters against Moto", () => {
  const table = uniqueName("worker-table");
  const bucket = uniqueName("worker-bucket");
  let restoreEnv = () => {};
  let ddb: DynamoDBClient;
  let s3: S3Client;
  let store: ObjectStore;
  let repo: DynamoAnalysisRepository;
  let publisher: DynamoBoothPublisher;
  let boothRepo: DynamoRepository;

  beforeAll(async () => {
    restoreEnv = assertLocalEmulator(endpoint ?? "");
    ddb = dynamoTestClient(endpoint ?? "");
    s3 = s3TestClient(endpoint ?? "");
    store = createS3ObjectStore(s3, bucket);
    repo = new DynamoAnalysisRepository(ddb, table, store);
    publisher = new DynamoBoothPublisher(ddb, table);
    boothRepo = new DynamoRepository(ddb, table);
    await ddb.send(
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
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  });

  afterAll(async () => {
    if (ddb) {
      try {
        await ddb.send(new DeleteTableCommand({ TableName: table }));
      } catch (err) {
        if (!isMissingResource(err)) throw err;
      } finally {
        ddb.destroy();
      }
    }
    if (s3) {
      try {
        let token: string | undefined;
        do {
          const list = await s3.send(
            new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }),
          );
          await Promise.all(
            (list.Contents ?? []).map((object) =>
              s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: object.Key })),
            ),
          );
          token = list.NextContinuationToken;
        } while (token);
        await s3.send(new DeleteBucketCommand({ Bucket: bucket }));
      } catch (err) {
        if (!isMissingResource(err)) throw err;
      } finally {
        s3.destroy();
      }
    }
    restoreEnv();
  });

  describe("S3 object store", () => {
    it("round-trips bytes, reports size and treats a missing key as absent", async () => {
      const key = `objects/${uniqueName("bytes")}.bin`;
      const body = new Uint8Array(2 * 1024 * 1024).fill(42);
      await store.putBytes(key, body, "application/octet-stream");
      expect(await store.exists(key)).toBe(true);
      expect(store.sizeOf).toBeDefined();
      expect(await store.sizeOf!(key)).toBe(body.length);
      const back = await store.getBytes(key);
      expect(back?.length).toBe(body.length);
      expect(back?.[12345]).toBe(42);

      const missing = `objects/${uniqueName("missing")}.bin`;
      expect(await store.exists(missing)).toBe(false);
      expect(await store.sizeOf!(missing)).toBeNull();
      expect(await store.getBytes(missing)).toBeNull();
    });

    it("uploads from a local file and downloads it back with its content type", async () => {
      const dir = await mkdtemp(join(tmpdir(), "agro-emulator-"));
      const source = join(dir, "source.bin");
      const target = join(dir, "target.bin");
      const bytes = Buffer.from("local file bytes");
      await writeFile(source, bytes);
      const key = `objects/${uniqueName("upload")}.bin`;
      try {
        await store.upload(key, source, "video/mp4");
        const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        expect(head.ContentType).toBe("video/mp4");
        await store.download(key, target);
        expect(await readFile(target)).toEqual(bytes);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  });

  describe("DynamoDB analysis repository", () => {
    it("merges twelve simultaneous patches without losing one", async () => {
      const id = uniqueName("patch");
      await boothRepo.putProject(project(id));
      const patches = Array.from({ length: 12 }, (_, i) => ({
        state: "analyzed",
        [`worker${i}`]: i,
      })) as unknown as ProjectPatch[];
      const results = await Promise.all(patches.map((patch) => repo.patchProject(id, patch)));
      expect(results).toHaveLength(12);
      const stored = (await boothRepo.getProject(id)) as unknown as Record<string, unknown>;
      for (let i = 0; i < 12; i += 1) expect(stored[`worker${i}`]).toBe(i);
    }, 60_000);

    it("keeps artifacts in the bucket, not in the table item", async () => {
      const id = uniqueName("artifacts");
      expect((await repo.getArtifacts(id)).shots).toEqual([]);
      const artifacts = {
        probe: null,
        shots: [{ id: "s1", startMs: 0, endMs: 10 }],
        cards: [],
        speech: [],
        speechMap: null,
        cues: [],
      };
      await repo.putArtifacts(id, artifacts as never);
      const stored = await s3.send(
        new GetObjectCommand({ Bucket: bucket, Key: `artifacts/${id}.json` }),
      );
      expect(JSON.parse(await stored.Body!.transformToString()).shots).toHaveLength(1);
      expect((await repo.getArtifacts(id)).shots).toHaveLength(1);
    });

    it("reads a Booth run, clears a cancel and ends the run in the Booth item format", async () => {
      const id = uniqueName("run");
      const body = {
        active: true,
        cancelRequested: true,
        startedAt: NOW,
        updatedAt: NOW,
        attempt: "a1",
      };
      await ddb.send(
        new PutItemCommand({
          TableName: table,
          Item: {
            pk: { S: `PROJECT#${id}` },
            sk: { S: "RUN" },
            body: { S: JSON.stringify(body) },
            active: { BOOL: true },
          },
        }),
      );
      expect(await repo.isCancelRequested(id)).toBe(true);
      await repo.clearCancelRequested(id);
      expect(await repo.isCancelRequested(id)).toBe(false);
      await repo.endRun(id, "a1", NOW);
      expect((await boothRepo.getRun(id))?.active).toBe(false);
    });
  });

  describe("worker to Booth shared keys", () => {
    it("publishes cues and a timeline the Booth reads back, with version guards", async () => {
      const id = uniqueName("shared");
      await publisher.putCue(id, cue("c1") as never);
      await publisher.putCue(id, cue("c2", { shotId: "s2" }) as never);
      await publisher.putCue(id, cue("c3") as never);
      expect((await publisher.listCueIds(id)).size).toBe(3);
      expect((await publisher.listDrafts(id)).size).toBe(2);
      expect((await boothRepo.listCues(id)).map((c) => c.id).sort()).toEqual(["c1", "c2", "c3"]);
      expect(await publisher.replaceDraft(id, cue("c1", { version: 2 }) as never, 1)).toBe(true);
      expect(await publisher.replaceDraft(id, cue("c1", { version: 3 }) as never, 1)).toBe(false);

      expect(await publisher.putTimeline(id, timeline(1) as never, null)).toBe(true);
      expect(await publisher.putTimeline(id, timeline(2) as never, null)).toBe(false);
      expect(await publisher.putTimeline(id, timeline(2) as never, 1)).toBe(true);
      expect((await boothRepo.getTimeline(id))?.version).toBe(2);
    });

    it("paginates cue listing past one DynamoDB page", async () => {
      const id = uniqueName("many-cues");
      for (let i = 0; i < 300; i += 1) {
        await publisher.putCue(id, cue(`cue-${String(i).padStart(3, "0")}`) as never);
      }
      expect((await publisher.listCues(id)).length).toBe(300);
      expect((await boothRepo.listCues(id)).length).toBe(300);
    }, 120_000);
  });

  describe("HTTP/1.1 clients for Polly and Bedrock Runtime", () => {
    it("reaches Polly with an explicit HTTP/1.1 handler", async () => {
      const polly = pollyTestClient(endpoint ?? "");
      const voices = await polly.send(new DescribeVoicesCommand({}));
      expect((voices.Voices?.length ?? 0) > 0).toBe(true);
      const audio = await polly.send(
        new SynthesizeSpeechCommand({ Text: "hi", VoiceId: "Joanna", OutputFormat: "mp3" }),
      );
      expect((await audio.AudioStream?.transformToByteArray())?.length).toBeGreaterThan(0);
      polly.destroy();
    });

    it("reaches Bedrock InvokeModel with an explicit HTTP/1.1 handler", async () => {
      const bedrock = bedrockTestClient(endpoint ?? "");
      const out = await bedrock.send(
        new InvokeModelCommand({
          modelId: "amazon.titan-text-express-v1",
          body: Buffer.from(JSON.stringify({ inputText: "hi" })),
          contentType: "application/json",
          accept: "application/json",
        }),
      );
      expect(out.$metadata.httpStatusCode).toBeLessThan(300);
      bedrock.destroy();
    });

    // Moto 5.2.5 serves a 500 HTML page for Converse. The worker's Converse calls are covered by
    // worker/test/drafter.test.ts with a fake client. Unskip this when Moto implements the action.
    it.skip("Moto does not implement Bedrock Converse", async () => {
      const bedrock = bedrockTestClient(endpoint ?? "");
      await bedrock.send(
        new ConverseCommand({
          modelId: "anthropic.claude-3-haiku-20240307-v1:0",
          messages: [{ role: "user", content: [{ text: "hi" }] }],
        }),
      );
      bedrock.destroy();
    });
  });
});

import { awsClientConfig } from "./aws";
import { mockEnabled, mockStorage } from "./mock";
import { e2eEnabled } from "./e2e";
import { bucketOrigin } from "../src/security-headers";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/** Presigned links expire after 300 seconds (REQ-SEC-006, Assumption A-16). */
export const UPLOAD_URL_SECONDS = 300;

/** Object storage for project media. The bucket is private. Browsers reach it only through URLs. */
export interface ObjectStorage {
  presignUpload(input: {
    key: string;
    contentType: string;
    sizeBytes: number;
    expiresInSeconds: number;
  }): Promise<string>;
  /** A short-lived GET link for one object (REQ-SEC-006). */
  presignDownload(key: string, expiresInSeconds: number): Promise<string>;
  /** Whether an object exists under this key. */
  exists(key: string): Promise<boolean>;
  /** Writes small text objects, such as exported WebVTT and sidecar files. */
  putText(key: string, body: string, contentType: string): Promise<void>;
  /** Removes every object whose key starts with `prefix`. Used when a project is deleted. */
  deletePrefix(prefix: string): Promise<void>;
}

/** S3 storage. A PUT is signed for one key, one content type and one content length. */
export function s3Storage(client: S3Client, bucket: string): ObjectStorage {
  return {
    presignUpload({ key, contentType, sizeBytes, expiresInSeconds }) {
      return getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          ContentType: contentType,
          ContentLength: sizeBytes,
        }),
        { expiresIn: expiresInSeconds },
      );
    },
    presignDownload(key, expiresInSeconds) {
      return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), {
        expiresIn: expiresInSeconds,
      });
    },
    async exists(key) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return true;
      } catch (error) {
        if (error instanceof Error && (error.name === "NotFound" || error.name === "NoSuchKey")) {
          return false;
        }
        throw error;
      }
    },
    async putText(key, body, contentType) {
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },
    async deletePrefix(prefix) {
      let token: string | undefined;
      do {
        const page = await client.send(
          new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: prefix,
            ContinuationToken: token,
          }),
        );
        const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []));
        if (keys.length > 0) {
          // S3 can answer 200 and still name keys it did not delete. Those keys stay, so the caller must
          // not treat the prefix as gone.
          const removed = await client.send(
            new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys } }),
          );
          const failed = removed.Errors?.length ?? 0;
          if (failed > 0) {
            throw new Error(`S3 kept ${failed} object(s) under the prefix ${prefix}.`);
          }
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token !== undefined);
    },
  };
}

/** Used when the bucket origin cannot be read from the test environment. */
const E2E_BUCKET_FALLBACK = "https://upload-bucket.s3.us-east-1.amazonaws.com";

/**
 * In-memory object storage for Playwright. Links keep the media bucket host so the Content-
 * Security-Policy still allows the browser PUT. Issuing an upload link marks the key as present,
 * which is how a local analyze call finds the source without an S3 round trip. The browser PUT is
 * answered by the test at that same URL.
 */
export function e2eStorage(env: NodeJS.ProcessEnv = process.env): ObjectStorage {
  const origin = bucketOrigin(env) ?? E2E_BUCKET_FALLBACK;
  const objects = new Map<string, string>();
  return {
    async presignUpload({ key }) {
      objects.set(key, "uploaded");
      return `${origin}/${key}`;
    },
    async presignDownload(key) {
      return `${origin}/${key}`;
    },
    async exists(key) {
      return objects.has(key);
    },
    async putText(key, body) {
      objects.set(key, body);
    },
    async deletePrefix(prefix) {
      for (const key of objects.keys()) {
        if (key.startsWith(prefix)) objects.delete(key);
      }
    },
  };
}

let shared: ObjectStorage | null = null;

/** The storage for this server process. `S3_BUCKET` must be set outside the local e2e switch. */
export function getStorage(env: NodeJS.ProcessEnv = process.env): ObjectStorage {
  if (shared) return shared;
  if (e2eEnabled(env)) {
    shared = e2eStorage(env);
    return shared;
  }
  if (mockEnabled(env)) {
    shared = mockStorage();
    return shared;
  }
  const bucket = env.S3_BUCKET?.trim();
  if (!bucket) throw new Error("S3_BUCKET is not set.");
  shared = s3Storage(new S3Client(awsClientConfig(env)), bucket);
  return shared;
}

import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/** Presigned upload links expire after 300 seconds (REQ-SEC-006, Assumption A-16). */
export const UPLOAD_URL_SECONDS = 300;

/** Object storage for project media. The bucket is private. Browsers reach it only through URLs. */
export interface ObjectStorage {
  presignUpload(input: {
    key: string;
    contentType: string;
    sizeBytes: number;
    expiresInSeconds: number;
  }): Promise<string>;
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
          await client.send(
            new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys } }),
          );
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token !== undefined);
    },
  };
}

let shared: ObjectStorage | null = null;

/** The storage for this server process. `S3_BUCKET` must be set. */
export function getStorage(env: NodeJS.ProcessEnv = process.env): ObjectStorage {
  if (shared) return shared;
  const bucket = env.S3_BUCKET?.trim();
  if (!bucket) throw new Error("S3_BUCKET is not set.");
  shared = s3Storage(new S3Client(env.AWS_REGION ? { region: env.AWS_REGION } : {}), bucket);
  return shared;
}

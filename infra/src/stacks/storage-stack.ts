import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

/** Regenerable objects expire after this many days (A-17). */
export const MEDIA_RETENTION_DAYS = 30;

/**
 * Prefixes that expire. Everything under them can be made again: frames and keyframes by a new
 * analysis, the description cache by a new draft, and the run artifacts by a new analysis (a resume
 * with no artifacts starts from the first stage, worker/src/handler.ts).
 *
 * Source video and exports under `projects/` and rendered cue audio under `audio/` are deliberately
 * absent. They last for the life of the project (A-17): the audio route never renders and cannot
 * serve a deleted object, and a reviewed project must stay listenable and exportable. Project delete
 * removes them (REQ-SEC-010). Scratch sub-prefixes, if one is added later, get their own rule; S3
 * lifecycle prefix filters are literal, so a wildcard form such as `projects/<id>/scratch/` is not a
 * single rule.
 */
export const EXPIRING_PREFIXES = ["frames/", "keyframes/", "cache/", "artifacts/"] as const;

/**
 * Superseded versions expire after this many days. Versioning protects source video, exports and
 * rendered cue audio from an accidental overwrite or delete; without a noncurrent expiration those
 * old versions would accumulate without bound and become an open-ended storage cost.
 */
export const NONCURRENT_VERSION_RETENTION_DAYS = 30;

/**
 * Prefixes holding permanent assets. Their current versions never expire (A-17, decision D-010):
 * only superseded versions do, for the window above. S3 lifecycle prefix filters are literal, so
 * each prefix needs its own rule.
 */
export const PERMANENT_PREFIXES = ["projects/", "audio/"] as const;

export type StorageStackProps = cdk.StackProps & {
  /**
   * Origins of the Booth that may PUT an upload to a presigned URL and GET media. Empty means no CORS
   * rule, so a browser upload fails until the owner sets BOOTH_ORIGINS. The presigned signature, not
   * the origin, authorizes each request.
   */
  readonly boothOrigins?: readonly string[];
};

/**
 * Private bucket for the source video, frames, audio and exports. Public access is blocked on every
 * setting. Server access logging goes to a separate bucket, never back into the media bucket itself.
 *
 * Encryption uses SSE-S3 (S3-managed keys), not a customer-managed KMS key (CMK). There is no
 * compliance or key-policy requirement for a CMK in this project, and SSE-S3 already encrypts every
 * object at rest while `enforceSSL` rejects plaintext requests in transit. A CMK would add key cost,
 * rotation and policy work without protecting data that is already private and TLS-only. If the
 * owner later takes on a regulatory requirement for a CMK, switch `encryption` to
 * `s3.BucketEncryption.KMS` and grant the worker and Booth roles the key actions CDK then requires.
 */
export class StorageStack extends cdk.Stack {
  readonly bucket: s3.Bucket;

  constructor(scope: Construct, id: string, props?: StorageStackProps) {
    super(scope, id, props);

    // Access logs may name object keys, so they get the same private, encrypted, TLS-only treatment.
    // CDK grants the S3 log-delivery service write access to this bucket (ACL or bucket policy per
    // the feature flag) when it is passed as `serverAccessLogsBucket` below.
    const logBucket = new s3.Bucket(this, "AccessLogBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    this.bucket = new s3.Bucket(this, "MediaBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      // CDK's concrete Bucket getter `isWebsite(): boolean | undefined` is not assignable to the
      // `IBucket.isWebsite?: boolean` interface under exactOptionalPropertyTypes; the object is a
      // real bucket in this stack, so the narrow cast is safe and keeps synth unchanged.
      serverAccessLogsBucket: logBucket as s3.IBucket,
      serverAccessLogsPrefix: "media-bucket-access-logs/",
      cors:
        props?.boothOrigins && props.boothOrigins.length > 0
          ? [
              {
                allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET, s3.HttpMethods.HEAD],
                allowedOrigins: [...props.boothOrigins],
                allowedHeaders: ["Content-Type", "Range"],
                exposedHeaders: ["ETag", "Content-Range", "Accept-Ranges"],
                maxAge: 3000,
              },
            ]
          : [],
      lifecycleRules: [
        ...EXPIRING_PREFIXES.map((prefix) => ({
          id: `expire-${prefix.replace("/", "")}`,
          enabled: true,
          prefix,
          expiration: cdk.Duration.days(MEDIA_RETENTION_DAYS),
          noncurrentVersionExpiration: cdk.Duration.days(NONCURRENT_VERSION_RETENTION_DAYS),
          abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
        })),
        // Current versions stay forever; only old versions of permanent assets are reclaimed.
        ...PERMANENT_PREFIXES.map((prefix) => ({
          id: `expire-old-versions-${prefix.replace("/", "")}`,
          enabled: true,
          prefix,
          noncurrentVersionExpiration: cdk.Duration.days(NONCURRENT_VERSION_RETENTION_DAYS),
        })),
      ],
      // Versioning is what makes the noncurrent-version rules above effective. It also lets an
      // accidental overwrite or delete of a permanent asset be recovered within the expiring window.
      versioned: true,
    });

    // The bucket name is generated by CloudFormation. The Booth needs it as S3_BUCKET (docs/deploy.md).
    new cdk.CfnOutput(this, "MediaBucketName", { value: this.bucket.bucketName });
  }
}

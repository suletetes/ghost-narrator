import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

/** Uploads and extracted frames expire after this many days (A-17). */
export const MEDIA_RETENTION_DAYS = 30;

/** Prefixes that expire. Source video and frames never stay longer than the retention period. */
export const EXPIRING_PREFIXES = ["uploads/", "frames/"] as const;

/** Private bucket for uploads, frames and exports. Public access is blocked on every setting. */
export class StorageStack extends cdk.Stack {
  readonly bucket: s3.Bucket;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.bucket = new s3.Bucket(this, "MediaBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      lifecycleRules: EXPIRING_PREFIXES.map((prefix) => ({
        id: `expire-${prefix.replace("/", "")}`,
        enabled: true,
        prefix,
        expiration: cdk.Duration.days(MEDIA_RETENTION_DAYS),
        abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
      })),
    });
  }
}

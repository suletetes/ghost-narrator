import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

/**
 * Key prefixes the Booth reads, writes or deletes: the source video and exports, rendered cue audio,
 * and, for a project delete, everything the worker writes (apps/booth/lib/projects.ts projectPrefixes).
 */
export const BOOTH_OBJECT_PREFIXES = [
  "projects/",
  "audio/",
  "keyframes/",
  "frames/",
  "cache/",
  "artifacts/",
] as const;

/**
 * DynamoDB actions the Booth sends (apps/booth/lib/repository/dynamo.ts). TransactWriteItems is
 * authorized by the item actions inside it (PutItem here), so it needs no action of its own.
 */
export const BOOTH_TABLE_ACTIONS = [
  "dynamodb:GetItem",
  "dynamodb:PutItem",
  "dynamodb:UpdateItem",
  "dynamodb:DeleteItem",
  "dynamodb:Query",
] as const;

export type BoothAccessStackProps = cdk.StackProps & {
  readonly bucket: s3.Bucket;
  readonly table: dynamodb.Table;
  readonly workerFunctionArn: string;
  /** The Vercel team slug, from the VERCEL_TEAM_SLUG context key. */
  readonly vercelTeamSlug: string;
  /** The Vercel project name, from the VERCEL_PROJECT_NAME context key. */
  readonly vercelProjectName: string;
};

/**
 * The role the Booth runs as on Vercel, through Vercel OIDC federation (ADR 0003, audit finding 1).
 * No access key exists. Only the production environment of one Vercel project may assume the role,
 * and the role reaches only the table, the media bucket prefixes and the worker function.
 *
 * Trust follows the Vercel docs "Connect to Amazon Web Services", team issuer mode, with the
 * `sts.amazonaws.com` audience the Booth asks for (apps/booth/lib/aws.ts).
 */
export class BoothAccessStack extends cdk.Stack {
  readonly roleArn: string;

  constructor(scope: Construct, id: string, props: BoothAccessStackProps) {
    super(scope, id, props);
    const issuerHost = `oidc.vercel.com/${props.vercelTeamSlug}`;

    const provider = new iam.CfnOIDCProvider(this, "VercelOidcProvider", {
      url: `https://${issuerHost}`,
      clientIdList: ["sts.amazonaws.com"],
    });

    const role = new iam.Role(this, "BoothRole", {
      description: "Ghost Narrator Booth on Vercel, production only, through OIDC.",
      maxSessionDuration: cdk.Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(provider.attrArn, {
        StringEquals: {
          [`${issuerHost}:aud`]: "sts.amazonaws.com",
          [`${issuerHost}:sub`]: `owner:${props.vercelTeamSlug}:project:${props.vercelProjectName}:environment:production`,
        },
      }),
    });

    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: [...BOOTH_TABLE_ACTIONS],
        resources: [props.table.tableArn],
      }),
    );
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
        resources: BOOTH_OBJECT_PREFIXES.map((prefix) => props.bucket.arnForObjects(`${prefix}*`)),
      }),
    );
    // ListBucket makes a missing key answer 404, which storage.exists reads as "not uploaded", and
    // lets a project delete list its prefixes. The prefix condition keeps listing inside the Booth's
    // own prefixes; it stays on this separate statement so the object statement above is unaffected.
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["s3:ListBucket"],
        resources: [props.bucket.bucketArn],
        conditions: {
          StringLike: { "s3:prefix": BOOTH_OBJECT_PREFIXES.map((prefix) => `${prefix}*`) },
        },
      }),
    );
    // This grant and the one WorkerStack makes for BOOTH_ROLE_NAME are mutually exclusive: buildApp
    // fails synth when both the Vercel context and BOOTH_ROLE_NAME are set (audit finding 8).
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["lambda:InvokeFunction"],
        resources: [props.workerFunctionArn],
      }),
    );

    this.roleArn = role.roleArn;
    // The Booth reads it as AWS_ROLE_ARN (docs/deploy.md).
    new cdk.CfnOutput(this, "BoothRoleArn", { value: role.roleArn });
  }
}

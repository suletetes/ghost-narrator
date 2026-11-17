import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

/**
 * The Lambda limit for one Worker invocation, from umbrella design section 10.1 (900 s). The handler
 * invocation budget (worker/src/handler.ts) uses the same value. The stage budgets stay provisional
 * until the G1 measurement (A-28).
 */
export const WORKER_TIMEOUT_SECONDS = 900;

/** Lambda scratch space for the worker, in MB. Holds the source video and the extracted frames. */
export const WORKER_EPHEMERAL_STORAGE_MB = 2048;

/**
 * Key prefixes the worker reads or writes: the source video, keyframes, title-card frames, rendered cue
 * audio, description cache entries, project artifacts and exports. Keys come from worker/src.
 */
export const WORKER_OBJECT_PREFIXES = [
  "projects/",
  "keyframes/",
  "frames/",
  "audio/",
  "cache/",
  "artifacts/",
] as const;

export type WorkerStackProps = cdk.StackProps & {
  readonly bucket: s3.Bucket;
  readonly table: dynamodb.Table;
  /** Image URI from WORKER_IMAGE_URI. The image is built and pushed outside CDK (planner decision 11). */
  readonly imageUri: string;
  /** From the BEDROCK_MODEL_ID CDK context key. Passed to the Worker as an environment variable. */
  readonly modelId: string;
  /** From the POLLY_VOICE_IDS CDK context key. Passed to the Worker as a comma separated list. */
  readonly voiceIds: readonly string[];
  /**
   * Optional. From the BOOTH_ROLE_NAME CDK context key: the name of the existing IAM role the Booth
   * runs as (its OIDC role, ADR 0003). When set, that role may invoke this worker function and no other.
   */
  readonly boothRoleName?: string;
  /** Optional. From WORKER_RESERVED_CONCURRENCY: caps parallel runs, and so the spend per minute. */
  readonly reservedConcurrency?: number;
};

/**
 * Strips the geography prefix of a cross-region inference profile id (for example `us.` in
 * `us.amazon.nova-lite-v1:0`). Bedrock routes a profile call to the base model in several regions, and
 * IAM checks the foundation model ARN in each destination region.
 */
export function baseModelId(modelId: string): string {
  return modelId.replace(/^(us-gov|us|eu|apac|jp|au|ca|global)\./, "");
}

/** Container Lambda for the ffmpeg worker, with its own execution role. */
export class WorkerStack extends cdk.Stack {
  readonly functionArn: string;
  /** The Booth invoke grant. Defined only when BOOTH_ROLE_NAME is set. */
  readonly boothInvokePolicy?: iam.Policy;

  constructor(scope: Construct, id: string, props: WorkerStackProps) {
    super(scope, id, props);

    const role = new iam.Role(this, "WorkerExecutionRole", {
      assumedBy: new iam.ServicePrincipal("lambda.amazonaws.com"),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName("service-role/AWSLambdaBasicExecutionRole"),
      ],
    });
    // The worker only gets and puts objects under its own prefixes. It never deletes (worker/src/store.ts).
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["s3:GetObject", "s3:PutObject"],
        resources: WORKER_OBJECT_PREFIXES.map((prefix) => props.bucket.arnForObjects(`${prefix}*`)),
      }),
    );
    // s3:ListBucket makes S3 answer a GetObject on a missing key with 404 NoSuchKey. Without it S3 answers
    // 403 AccessDenied, and worker/src/store.ts would fail a normal cache miss. The trade-off: the role can
    // list object key names in the bucket. No prefix condition, because it may not apply to GetObject.
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["s3:ListBucket"],
        resources: [props.bucket.bucketArn],
      }),
    );
    // The worker reads and writes items with GetItem, PutItem and Query only (worker/src/repository.ts).
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query"],
        resources: [props.table.tableArn],
      }),
    );
    // The measurer renders each cue with Amazon Polly (REQ-SCH-001). Polly actions take no resource ARN.
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["polly:SynthesizeSpeech"],
        resources: ["*"],
      }),
    );
    // The drafter and the title-card reader call Bedrock Converse, which needs bedrock:InvokeModel on the
    // calling role. The grant names only the configured model. The inference profile ARN covers a model
    // id that is an inference profile; the foundation model ARN covers a plain model id.
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["bedrock:InvokeModel"],
        resources: [
          `arn:${this.partition}:bedrock:${this.region}::foundation-model/${props.modelId}`,
          // A cross-region profile also needs the base model in every destination region.
          `arn:${this.partition}:bedrock:*::foundation-model/${baseModelId(props.modelId)}`,
          `arn:${this.partition}:bedrock:${this.region}:${this.account}:inference-profile/${props.modelId}`,
        ],
      }),
    );

    // An async invoke that fails is not retried: a retry would start a second run of the same attempt
    // while the Booth already shows the first one as failed (audit finding 8). The event goes to this
    // queue instead, so the owner can see it. The queue holds only the event, which carries ids.
    const failures = new sqs.Queue(this, "WorkerFailureQueue", {
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: cdk.Duration.days(14),
    });
    failures.grantSendMessages(role);

    const worker = new lambda.CfnFunction(this, "WorkerFunction", {
      packageType: "Image",
      code: { imageUri: props.imageUri },
      role: role.roleArn,
      memorySize: 2048,
      timeout: WORKER_TIMEOUT_SECONDS,
      // The image is built for linux/amd64 (worker/Dockerfile).
      architectures: ["x86_64"],
      // The source and frames sit in /tmp during a run. The default 512 MB is below the upload limit.
      ephemeralStorage: { size: WORKER_EPHEMERAL_STORAGE_MB },
      ...(props.reservedConcurrency === undefined
        ? {}
        : { reservedConcurrentExecutions: props.reservedConcurrency }),
      environment: {
        variables: {
          S3_BUCKET: props.bucket.bucketName,
          DDB_TABLE: props.table.tableName,
          BEDROCK_MODEL_ID: props.modelId,
          POLLY_VOICE_IDS: props.voiceIds.join(","),
        },
      },
    });

    const invokeConfig = new lambda.CfnEventInvokeConfig(this, "WorkerInvokeConfig", {
      functionName: worker.ref,
      qualifier: "$LATEST",
      maximumRetryAttempts: 0,
      maximumEventAgeInSeconds: 60,
      destinationConfig: { onFailure: { destination: failures.queueArn } },
    });
    // Lambda checks that the role may send to the destination when the config is created.
    invokeConfig.node.addDependency(role);

    this.functionArn = worker.attrArn;

    // CloudFormation generates the function name. The Booth reads it as WORKER_FUNCTION_NAME (docs/deploy.md).
    new cdk.CfnOutput(this, "WorkerFunctionName", { value: worker.ref });

    if (props.boothRoleName !== undefined) {
      // Least privilege: lambda:InvokeFunction on this one function only. IAM cannot limit an invoke to
      // one event kind, so the worker refuses unknown events (worker/src/lambda.ts parseServiceEvent).
      this.boothInvokePolicy = new iam.Policy(this, "BoothInvokeWorkerPolicy", {
        roles: [iam.Role.fromRoleName(this, "BoothRole", props.boothRoleName)],
        statements: [
          new iam.PolicyStatement({
            actions: ["lambda:InvokeFunction"],
            resources: [worker.attrArn],
          }),
        ],
      });
    }
  }
}

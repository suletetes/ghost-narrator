import * as cdk from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cloudwatchActions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subscriptions from "aws-cdk-lib/aws-sns-subscriptions";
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
   * Mutually exclusive with the BoothAccessStack grant (buildApp fails synth if both are supplied).
   */
  readonly boothRoleName?: string;
  /**
   * Optional. From WORKER_RESERVED_CONCURRENCY: caps parallel runs, and so the spend per minute.
   * Undefined means the owner opted out with `none`; readWorkerReservedConcurrency applies the
   * default of 2, so this stack does not need a second default.
   */
  readonly reservedConcurrency?: number;
  /** From BUDGET_ALERT_EMAIL. Receives the alarm for failed async events left on the failure queue. */
  readonly alertEmail: string;
  /** Optional. From BEDROCK_INFERENCE_REGIONS: explicit destination regions for a cross-region profile. */
  readonly inferenceRegions?: readonly string[];
};

/**
 * Strips the geography prefix of a cross-region inference profile id (for example `us.` in
 * `us.amazon.nova-lite-v1:0`). Bedrock routes a profile call to the base model in several regions, and
 * IAM checks the foundation model ARN in each destination region.
 */
export function baseModelId(modelId: string): string {
  return modelId.replace(/^(us-gov|us|eu|apac|jp|au|ca|global)\./, "");
}

/**
 * Destination regions behind each AWS cross-region inference-profile geography. Bedrock evaluates
 * bedrock:InvokeModel against the base-model ARN in every destination region, so the grant names
 * those regions explicitly. A wildcard region would also grant the model in unrelated regions.
 * The owner can override them for their account with the BEDROCK_INFERENCE_REGIONS context key.
 */
export const INFERENCE_PROFILE_REGIONS: Readonly<Record<string, readonly string[]>> = {
  us: ["us-east-1", "us-east-2", "us-west-2"],
  eu: ["eu-west-1", "eu-west-2", "eu-central-1"],
  apac: ["ap-southeast-1", "ap-southeast-2", "ap-northeast-1"],
  jp: ["ap-northeast-1", "ap-northeast-2"],
  au: ["ap-southeast-2", "ap-southeast-4"],
  ca: ["ca-central-1", "ca-west-1"],
  "us-gov": ["us-gov-west-1", "us-gov-east-1"],
};

const GEOGRAPHY_PREFIX = /^(us-gov|us|eu|apac|jp|au|ca|global)\./;

/** The geography prefix of an inference-profile id, or undefined for a plain model id. */
export function inferenceProfileGeography(modelId: string): string | undefined {
  return GEOGRAPHY_PREFIX.exec(modelId)?.[1];
}

/**
 * Base-model ARNs for the regions backing a cross-region inference profile. A plain model id needs
 * none because the in-region ARN already covers it. An unknown geography stops synth instead of
 * granting a region wildcard (audit finding 2).
 */
export function foundationModelArns(
  partition: string,
  modelId: string,
  regionsOverride?: readonly string[],
): string[] {
  const geography = inferenceProfileGeography(modelId);
  if (geography === undefined) return [];
  const regions = regionsOverride ?? INFERENCE_PROFILE_REGIONS[geography];
  if (regions === undefined || regions.length === 0) {
    throw new Error(
      "BEDROCK_MODEL_ID uses an inference-profile geography with no known destination regions. Pass -c BEDROCK_INFERENCE_REGIONS=<region,region> to name them; no region wildcard is granted.",
    );
  }
  return regions.map(
    (region) => `arn:${partition}:bedrock:${region}::foundation-model/${baseModelId(modelId)}`,
  );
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
    // 403 AccessDenied, and worker/src/store.ts would fail a normal cache miss. The prefix condition keeps
    // listing inside the worker's own prefixes; S3 also uses it to decide 404 versus 403 for GetObject.
    // It stays on this separate statement, so the GetObject/PutObject statement above is unaffected.
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["s3:ListBucket"],
        resources: [props.bucket.bucketArn],
        conditions: {
          StringLike: { "s3:prefix": WORKER_OBJECT_PREFIXES.map((prefix) => `${prefix}*`) },
        },
      }),
    );
    // The worker reads and writes items with GetItem, PutItem and Query only (worker/src/repository.ts).
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query"],
        resources: [props.table.tableArn],
      }),
    );
    // The measurer renders each cue with Amazon Polly (REQ-SCH-001). Polly actions take no resource
    // ARN, so IAM cannot restrict this to a voice; `*` on the resource is required and is not a
    // wildcard on the action or on any data. The POLLY_VOICE_IDS allowlist is enforced in the worker
    // process (worker/src/measure/types.ts validateMeasureInput, used by worker/src/measure/polly.ts),
    // which refuses a voice outside the list before making a Polly call. Keep voice ids out of IAM
    // policies and synth output; they are only passed as the worker's environment variable.
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["polly:SynthesizeSpeech"],
        resources: ["*"],
      }),
    );
    // The drafter and the title-card reader call Bedrock Converse, which needs bedrock:InvokeModel on the
    // calling role. The grant names only the configured model. The inference profile ARN covers a model
    // id that is an inference profile; the foundation model ARN covers a plain model id. A cross-region
    // profile also needs the base model in each destination region, listed explicitly rather than with
    // a `*` region (audit finding 2).
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["bedrock:InvokeModel"],
        resources: [
          `arn:${this.partition}:bedrock:${this.region}::foundation-model/${baseModelId(props.modelId)}`,
          ...foundationModelArns(this.partition, props.modelId, props.inferenceRegions),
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

    // Nothing drains this queue: it exists so a failed event is inspectable. Without an alarm an
    // unconsumed message is indistinguishable from a silent loss (audit finding 4). Alarm on one
    // visible message and email the address already used for budget alerts, so no second secret or
    // address has to be configured.
    const failureTopic = new sns.Topic(this, "WorkerFailureTopic", {
      displayName: "Ghost Narrator worker failures",
    });
    failureTopic.addSubscription(new subscriptions.EmailSubscription(props.alertEmail));

    const failureAlarm = new cloudwatch.Alarm(this, "WorkerFailureAlarm", {
      metric: failures.metricApproximateNumberOfMessagesVisible(),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmDescription: "A failed async worker event is waiting in the failure queue.",
    });
    failureAlarm.addAlarmAction(new cloudwatchActions.SnsAction(failureTopic));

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
      // A small reservation is the default from config (finding 5). Undefined here only when the
      // owner explicitly opted out with `none`, which leaves concurrency unbounded on purpose.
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
      // This grant and the one in BoothAccessStack are mutually exclusive: buildApp fails synth when
      // both BOOTH_ROLE_NAME and the Vercel context are set (audit finding 8).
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

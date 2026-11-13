import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

/** Name the Booth uses as WORKER_FUNCTION_NAME. */
export const WORKER_FUNCTION_NAME = "ghost-narrator-worker";

/** Timeout is provisional until the G1 measurement is recorded (A-28). */
export const WORKER_TIMEOUT_SECONDS = 300;

export type WorkerStackProps = cdk.StackProps & {
  readonly bucket: s3.Bucket;
  readonly table: dynamodb.Table;
  /** Image URI from WORKER_IMAGE_URI. The image is built and pushed outside CDK (planner decision 11). */
  readonly imageUri: string;
  /** From the BEDROCK_MODEL_ID CDK context key. Passed to the Worker as an environment variable. */
  readonly modelId: string;
  /** From the POLLY_VOICE_IDS CDK context key. Passed to the Worker as a comma separated list. */
  readonly voiceIds: readonly string[];
};

/** Container Lambda for the ffmpeg worker, with its own execution role. */
export class WorkerStack extends cdk.Stack {
  readonly functionArn: string;

  constructor(scope: Construct, id: string, props: WorkerStackProps) {
    super(scope, id, props);

    const role = new iam.Role(this, "WorkerExecutionRole", {
      assumedBy: new iam.ServicePrincipal("lambda.amazonaws.com"),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName("service-role/AWSLambdaBasicExecutionRole"),
      ],
    });
    props.bucket.grantReadWrite(role);
    props.table.grantReadWriteData(role);

    const worker = new lambda.CfnFunction(this, "WorkerFunction", {
      functionName: WORKER_FUNCTION_NAME,
      packageType: "Image",
      code: { imageUri: props.imageUri },
      role: role.roleArn,
      memorySize: 2048,
      timeout: WORKER_TIMEOUT_SECONDS,
      environment: {
        variables: {
          S3_BUCKET: props.bucket.bucketName,
          DDB_TABLE: props.table.tableName,
          BEDROCK_MODEL_ID: props.modelId,
          POLLY_VOICE_IDS: props.voiceIds.join(","),
        },
      },
    });

    this.functionArn = worker.attrArn;
  }
}

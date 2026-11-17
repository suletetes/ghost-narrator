import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import type { Construct } from "constructs";

/** On-demand table with a generated name and string keys pk and sk, matching apps/booth/lib/repository/dynamo.ts. */
export class DataStack extends cdk.Stack {
  readonly table: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.table = new dynamodb.Table(this, "AppTable", {
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      // Sessions, idempotency records and counters carry an expiry epoch here, so they do not pile up
      // (audit finding 9). The name matches TTL_ATTRIBUTE in apps/booth/lib/repository/dynamo.ts.
      timeToLiveAttribute: "ttl",
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // CloudFormation generates the name, so a retained table never clashes with a later deploy (aws.md rule 2).
    // The Booth reads it as DDB_TABLE (docs/deploy.md).
    new cdk.CfnOutput(this, "TableName", { value: this.table.tableName });
  }
}

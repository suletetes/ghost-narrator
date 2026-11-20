import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import {
  readBoothOrigins,
  readBoothRoleName,
  readConfig,
  readVercelContext,
  readWorkerReservedConcurrency,
  REQUIRED_ENV,
} from "../src/config.ts";
import { EXPIRING_PREFIXES, MEDIA_RETENTION_DAYS } from "../src/stacks/storage-stack.ts";
import { ecrRepositoryOf } from "../src/stacks/deploy-stack.ts";
import { baseModelId, WORKER_OBJECT_PREFIXES } from "../src/stacks/worker-stack.ts";

const config = {
  workerImageUri: "ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/ghost-narrator-worker:test",
  budgetAlertEmail: "alerts@example.com",
  githubRepository: "owner/ghost-narrator",
};

/** Test values only. The real values come from the owner's deploy config, never from a default. */
const CONTEXT = { BEDROCK_MODEL_ID: "test-model-id", POLLY_VOICE_IDS: "Joanna, Matthew" };

function templates(): Record<string, Template> {
  const app = buildApp(config, CONTEXT);
  const names = [
    "GhostNarratorStorage",
    "GhostNarratorData",
    "GhostNarratorWorker",
    "GhostNarratorDeploy",
    "GhostNarratorBudgets",
  ];
  return Object.fromEntries(
    names.map((name) => [name, Template.fromStack(app.node.findChild(name) as cdk.Stack)]),
  );
}

describe("BOOTH_ORIGINS and the bucket CORS rule", () => {
  const corsOf = (context: Record<string, string>): unknown => {
    const app = buildApp(config, { ...CONTEXT, ...context });
    const template = Template.fromStack(app.node.findChild("GhostNarratorStorage") as cdk.Stack);
    const [bucket] = Object.values(template.findResources("AWS::S3::Bucket"));
    return (bucket as { Properties: { CorsConfiguration?: unknown } }).Properties.CorsConfiguration;
  };

  it("makes no CORS rule when BOOTH_ORIGINS is not set", () => {
    expect(corsOf({})).toBeUndefined();
  });

  it("makes one exact rule for the listed origins", () => {
    expect(
      corsOf({ BOOTH_ORIGINS: "https://booth.example.com, https://b.example.org:8443" }),
    ).toEqual({
      CorsRules: [
        {
          AllowedHeaders: ["Content-Type", "Range"],
          AllowedMethods: ["PUT", "GET", "HEAD"],
          AllowedOrigins: ["https://booth.example.com", "https://b.example.org:8443"],
          ExposedHeaders: ["ETag", "Content-Range", "Accept-Ranges"],
          MaxAge: 3000,
        },
      ],
    });
  });

  it("refuses a wildcard, a path, plain http and an empty list, naming the key and no value", () => {
    for (const bad of [
      "*",
      "https://*.vercel.app",
      "https://example.com/app",
      "http://example.com",
      " , ",
    ]) {
      let message = "";
      try {
        readBoothOrigins(() => bad);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message, bad).toMatch(/BOOTH_ORIGINS/);
      if (bad.trim().length > 3) expect(message, bad).not.toContain(bad.trim());
    }
  });

  it("allows http://localhost with a port for local runs", () => {
    expect(readBoothOrigins(() => "http://localhost:3000")).toEqual(["http://localhost:3000"]);
  });
});

describe("baseModelId", () => {
  it("strips a geography prefix and leaves a plain model id alone", () => {
    expect(baseModelId("us.amazon.nova-lite-v1:0")).toBe("amazon.nova-lite-v1:0");
    expect(baseModelId("eu.anthropic.claude-3-haiku-20240307-v1:0")).toBe(
      "anthropic.claude-3-haiku-20240307-v1:0",
    );
    expect(baseModelId("amazon.nova-lite-v1:0")).toBe("amazon.nova-lite-v1:0");
  });
});

describe("worker context (BEDROCK_MODEL_ID, POLLY_VOICE_IDS; no defaults)", () => {
  it("fails synth with the name of a missing key, and no default is used", () => {
    expect(() => buildApp(config)).toThrow(/CDK context BEDROCK_MODEL_ID is not set/);
    expect(() => buildApp(config, { BEDROCK_MODEL_ID: "m" })).toThrow(
      /CDK context POLLY_VOICE_IDS is not set/,
    );
  });

  it("refuses a voice list with no voice", () => {
    expect(() => buildApp(config, { BEDROCK_MODEL_ID: "m", POLLY_VOICE_IDS: " , " })).toThrow(
      /POLLY_VOICE_IDS lists no voice/,
    );
  });

  it("passes both values to the worker function environment, trimmed", () => {
    const worker = Template.fromStack(
      buildApp(config, CONTEXT).node.findChild("GhostNarratorWorker") as cdk.Stack,
    );
    worker.hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: Match.objectLike({
          BEDROCK_MODEL_ID: "test-model-id",
          POLLY_VOICE_IDS: "Joanna,Matthew",
        }),
      },
    });
  });
});

describe("worker Polly permission and the Booth invoke grant (REQ-SCH-001, least privilege)", () => {
  it("lets the worker role call Polly SynthesizeSpeech, and nothing else in Polly", () => {
    const worker = Template.fromStack(
      buildApp(config, CONTEXT).node.findChild("GhostNarratorWorker") as cdk.Stack,
    );
    worker.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "polly:SynthesizeSpeech",
            Effect: "Allow",
          }),
        ]),
      },
    });
  });

  it("allows no Polly action other than SynthesizeSpeech", () => {
    const worker = Template.fromStack(
      buildApp(config, CONTEXT).node.findChild("GhostNarratorWorker") as cdk.Stack,
    );
    const actions = JSON.stringify(Object.values(worker.findResources("AWS::IAM::Policy"))).match(
      /polly:[A-Za-z]+/g,
    );
    expect([...new Set(actions ?? [])]).toEqual(["polly:SynthesizeSpeech"]);
  });

  it("lets the worker role call Bedrock InvokeModel on the configured model only", () => {
    const worker = Template.fromStack(
      buildApp(config, CONTEXT).node.findChild("GhostNarratorWorker") as cdk.Stack,
    );
    const statements = Object.values(worker.findResources("AWS::IAM::Policy")).flatMap(
      (policy) =>
        (
          policy as {
            Properties: { PolicyDocument: { Statement: Array<Record<string, unknown>> } };
          }
        ).Properties.PolicyDocument.Statement,
    );
    const bedrock = statements.filter((statement) => statement.Action === "bedrock:InvokeModel");
    expect(bedrock).toHaveLength(1);
    expect(bedrock[0]).toMatchObject({ Effect: "Allow" });
    const resources = JSON.stringify(bedrock[0]?.Resource);
    expect(resources).toContain("foundation-model/test-model-id");
    expect(resources).toContain("inference-profile/test-model-id");
    expect(resources).not.toContain('"*"');
  });

  it("makes no Booth grant when BOOTH_ROLE_NAME is not set", () => {
    const worker = Template.fromStack(
      buildApp(config, CONTEXT).node.findChild("GhostNarratorWorker") as cdk.Stack,
    );
    const policies = worker.findResources("AWS::IAM::Policy");
    for (const policy of Object.values(policies)) {
      const statements = (policy as { Properties: { PolicyDocument: { Statement: unknown[] } } })
        .Properties.PolicyDocument.Statement;
      expect(JSON.stringify(statements)).not.toContain("lambda:InvokeFunction");
    }
  });

  it("lets only the named Booth role invoke only the worker function", () => {
    const worker = Template.fromStack(
      buildApp(config, { ...CONTEXT, BOOTH_ROLE_NAME: "booth-oidc-role" }).node.findChild(
        "GhostNarratorWorker",
      ) as cdk.Stack,
    );
    worker.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: [
          {
            Action: "lambda:InvokeFunction",
            Effect: "Allow",
            Resource: { "Fn::GetAtt": [Match.stringLikeRegexp("WorkerFunction"), "Arn"] },
          },
        ],
      },
      Roles: ["booth-oidc-role"],
    });
  });

  it("refuses a BOOTH_ROLE_NAME that is not an IAM role name, and names the key", () => {
    expect(() => readBoothRoleName(() => "bad name with spaces")).toThrow(/BOOTH_ROLE_NAME/);
    expect(() => readBoothRoleName(() => "")).toThrow(/BOOTH_ROLE_NAME/);
    expect(readBoothRoleName(() => undefined)).toBeUndefined();
    expect(readBoothRoleName(() => " booth-role ")).toBe("booth-role");
  });
});

describe("worker S3 grant (least privilege)", () => {
  it("allows get and put only under the worker prefixes, and list only on the media bucket", () => {
    const worker = Template.fromStack(
      buildApp(config, CONTEXT).node.findChild("GhostNarratorWorker") as cdk.Stack,
    );
    const statements = Object.values(worker.findResources("AWS::IAM::Policy")).flatMap(
      (policy) =>
        (
          policy as {
            Properties: { PolicyDocument: { Statement: Array<Record<string, unknown>> } };
          }
        ).Properties.PolicyDocument.Statement,
    );
    const s3 = statements.filter((statement) => JSON.stringify(statement.Action).includes("s3:"));
    expect(s3).toHaveLength(2);

    const objects = s3.find((statement) => statement.Action !== "s3:ListBucket");
    expect(objects?.Action).toEqual(["s3:GetObject", "s3:PutObject"]);
    const objectResources = JSON.stringify(objects?.Resource);
    for (const prefix of WORKER_OBJECT_PREFIXES) {
      expect(objectResources).toContain(`/${prefix}*"`);
    }
    expect(objectResources).not.toContain('"/*"');

    const list = s3.find((statement) => statement.Action === "s3:ListBucket");
    expect(list).toMatchObject({ Effect: "Allow" });
    expect(list?.Condition).toBeUndefined();
    expect(JSON.stringify(list?.Resource)).toContain("MediaBucket");
    expect(JSON.stringify(s3)).not.toMatch(/s3:(Delete|Abort|\*)/);
  });
});

describe("worker DynamoDB grant (least privilege)", () => {
  it("allows only GetItem, PutItem and Query, on the app table", () => {
    const worker = Template.fromStack(
      buildApp(config, CONTEXT).node.findChild("GhostNarratorWorker") as cdk.Stack,
    );
    const statements = Object.values(worker.findResources("AWS::IAM::Policy")).flatMap(
      (policy) =>
        (
          policy as {
            Properties: { PolicyDocument: { Statement: Array<Record<string, unknown>> } };
          }
        ).Properties.PolicyDocument.Statement,
    );
    const ddb = statements.filter((statement) =>
      JSON.stringify(statement.Action).includes("dynamodb:"),
    );
    expect(ddb).toHaveLength(1);
    expect(ddb[0]?.Action).toEqual(["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query"]);
    expect(JSON.stringify(ddb[0]?.Resource)).toContain("AppTable");
  });
});

describe("infra stacks (A-17, planner decision 11, budgets, OIDC)", () => {
  const stacks = templates();

  it("keeps the media bucket private with every public access block on (REQ-SEC-001)", () => {
    stacks.GhostNarratorStorage!.hasResourceProperties("AWS::S3::Bucket", {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
  });

  it("outputs the media bucket name, the value of the Booth S3_BUCKET setting", () => {
    stacks.GhostNarratorStorage!.hasOutput("MediaBucketName", {
      Value: { Ref: Match.stringLikeRegexp("^MediaBucket") },
    });
  });

  it("names the table and the worker function through CloudFormation, not fixed strings (aws.md rule 2)", () => {
    const table = Object.values(stacks.GhostNarratorData!.findResources("AWS::DynamoDB::Table"));
    expect(table).toHaveLength(1);
    expect((table[0] as { Properties: Record<string, unknown> }).Properties).not.toHaveProperty(
      "TableName",
    );
    const fn = Object.values(stacks.GhostNarratorWorker!.findResources("AWS::Lambda::Function"));
    expect(fn).toHaveLength(1);
    expect((fn[0] as { Properties: Record<string, unknown> }).Properties).not.toHaveProperty(
      "FunctionName",
    );
  });

  it("outputs the table name and the worker function name for DDB_TABLE and WORKER_FUNCTION_NAME", () => {
    stacks.GhostNarratorData!.hasOutput("TableName", {
      Value: { Ref: Match.stringLikeRegexp("^AppTable") },
    });
    stacks.GhostNarratorWorker!.hasOutput("WorkerFunctionName", {
      Value: { Ref: Match.stringLikeRegexp("^WorkerFunction") },
    });
  });

  it("expires regenerable objects after 30 days, including source videos and exports (A-17, D-010)", () => {
    const rules = stacks.GhostNarratorStorage!.findResources("AWS::S3::Bucket");
    const [bucket] = Object.values(rules);
    const lifecycle = (
      bucket as {
        Properties: { LifecycleConfiguration: { Rules: Array<Record<string, unknown>> } };
      }
    ).Properties.LifecycleConfiguration.Rules;
    expect(lifecycle.map((rule) => rule.Prefix)).toEqual([...EXPIRING_PREFIXES]);
    for (const rule of lifecycle) {
      expect(rule.ExpirationInDays).toBe(MEDIA_RETENTION_DAYS);
      expect(rule.Status).toBe("Enabled");
    }
    const prefixes = lifecycle.map((r) => r.Prefix);
    // Source video, exports and rendered cue audio live for the project (A-17). Only regenerable
    // media expires.
    expect(prefixes).not.toContain("projects/");
    expect(prefixes).not.toContain("audio/");
    expect(prefixes).toEqual(expect.arrayContaining(["frames/", "keyframes/", "cache/"]));
  });

  it("uses an on-demand DynamoDB table with string keys pk and sk", () => {
    stacks.GhostNarratorData!.hasResourceProperties("AWS::DynamoDB::Table", {
      BillingMode: "PAY_PER_REQUEST",
      KeySchema: [
        { AttributeName: "pk", KeyType: "HASH" },
        { AttributeName: "sk", KeyType: "RANGE" },
      ],
      PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: true },
    });
  });

  it("expires items through the ttl attribute the Booth writes (audit finding 9)", () => {
    stacks.GhostNarratorData!.hasResourceProperties("AWS::DynamoDB::Table", {
      // Must match TTL_ATTRIBUTE in apps/booth/lib/repository/dynamo.ts.
      TimeToLiveSpecification: { AttributeName: "ttl", Enabled: true },
    });
  });

  it("runs the worker as a container Lambda whose image comes from WORKER_IMAGE_URI", () => {
    stacks.GhostNarratorWorker!.hasResourceProperties("AWS::Lambda::Function", {
      PackageType: "Image",
      Code: { ImageUri: config.workerImageUri },
    });
  });

  it("sets the worker timeout to the 900 s Lambda limit and 2048 MB of memory", () => {
    stacks.GhostNarratorWorker!.hasResourceProperties("AWS::Lambda::Function", {
      Timeout: 900,
      MemorySize: 2048,
    });
  });

  it("creates two budget alarms at 25 and 50 USD", () => {
    stacks.GhostNarratorBudgets!.resourceCountIs("AWS::Budgets::Budget", 2);
    for (const limit of [25, 50]) {
      stacks.GhostNarratorBudgets!.hasResourceProperties("AWS::Budgets::Budget", {
        Budget: Match.objectLike({ BudgetLimit: { Amount: limit, Unit: "USD" } }),
      });
    }
  });

  it("emails each budget alert early at 50/80 percent, at 100 percent actual and at 100 percent forecast", () => {
    for (const limit of [25, 50]) {
      const subscribers = [{ SubscriptionType: "EMAIL", Address: config.budgetAlertEmail }];
      const notification = (notificationType: string, threshold: number) => ({
        Notification: {
          NotificationType: notificationType,
          ComparisonOperator: "GREATER_THAN",
          Threshold: threshold,
          ThresholdType: "PERCENTAGE",
        },
        Subscribers: subscribers,
      });
      stacks.GhostNarratorBudgets!.hasResourceProperties("AWS::Budgets::Budget", {
        Budget: Match.objectLike({ BudgetLimit: { Amount: limit, Unit: "USD" } }),
        NotificationsWithSubscribers: Match.arrayWith([
          notification("ACTUAL", 50),
          notification("ACTUAL", 80),
          notification("ACTUAL", 100),
          notification("FORECASTED", 100),
        ]),
      });
    }
  });

  it("trusts GitHub OIDC only for the configured repository on the default branch", () => {
    stacks.GhostNarratorDeploy!.hasResourceProperties("AWS::IAM::Role", {
      AssumeRolePolicyDocument: Match.objectLike({
        Statement: [
          Match.objectLike({
            Action: "sts:AssumeRoleWithWebIdentity",
            Condition: {
              StringEquals: {
                "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
                "token.actions.githubusercontent.com:sub":
                  "repo:owner/ghost-narrator:ref:refs/heads/main",
              },
            },
          }),
        ],
      }),
    });
  });

  it("lets the deploy role update the worker function and push only to the worker repository", () => {
    stacks.GhostNarratorDeploy!.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: [
          {
            Action: ["lambda:UpdateFunctionCode", "lambda:GetFunction"],
            Effect: "Allow",
            Resource: { "Fn::ImportValue": Match.stringLikeRegexp("WorkerFunction") },
          },
          {
            Action: [
              "ecr:BatchCheckLayerAvailability",
              "ecr:BatchGetImage",
              "ecr:CompleteLayerUpload",
              "ecr:GetDownloadUrlForLayer",
              "ecr:InitiateLayerUpload",
              "ecr:PutImage",
              "ecr:UploadLayerPart",
            ],
            Effect: "Allow",
            Resource: {
              "Fn::Join": [
                "",
                [
                  "arn:",
                  { Ref: "AWS::Partition" },
                  ":ecr:us-east-1:",
                  { Ref: "AWS::AccountId" },
                  ":repository/ghost-narrator-worker",
                ],
              ],
            },
          },
          { Action: "ecr:GetAuthorizationToken", Effect: "Allow", Resource: "*" },
        ],
      },
    });
  });

  it("reads the ECR repository from the image URI and refuses a URI that is not ECR", () => {
    expect(ecrRepositoryOf("123456789012.dkr.ecr.eu-west-1.amazonaws.com/team/worker:v1")).toEqual({
      region: "eu-west-1",
      name: "team/worker",
    });
    expect(ecrRepositoryOf("ghcr.io/owner/worker:v1")).toBeNull();
    expect(() =>
      buildApp({ ...config, workerImageUri: "ghcr.io/owner/worker:v1" }, CONTEXT),
    ).toThrow(/WORKER_IMAGE_URI/);
  });

  it("creates no IAM access keys in any stack", () => {
    for (const stack of Object.values(stacks)) {
      stack.resourceCountIs("AWS::IAM::AccessKey", 0);
      stack.resourceCountIs("AWS::IAM::User", 0);
    }
  });
});

describe("readConfig", () => {
  const env = {
    WORKER_IMAGE_URI: config.workerImageUri,
    BUDGET_ALERT_EMAIL: config.budgetAlertEmail,
    GITHUB_REPOSITORY: config.githubRepository,
  };

  it("returns the settings when every name is set", () => {
    expect(readConfig(env)).toEqual(config);
  });

  it("names the missing variables and never prints a value", () => {
    const error = (() => {
      try {
        readConfig({ ...env, WORKER_IMAGE_URI: "" });
        return undefined;
      } catch (caught) {
        return caught as Error;
      }
    })();
    expect(error?.message).toBe("Missing required environment variables: WORKER_IMAGE_URI");
    expect(error?.message).not.toContain(config.budgetAlertEmail);
  });

  it("rejects a malformed email and repository without echoing it", () => {
    expect(() => readConfig({ ...env, BUDGET_ALERT_EMAIL: "not-an-email" })).toThrow(
      "BUDGET_ALERT_EMAIL is not an email address",
    );
    expect(() => readConfig({ ...env, GITHUB_REPOSITORY: "no-slash" })).toThrow(
      "GITHUB_REPOSITORY must have the form owner/name",
    );
  });

  it("lists every required name", () => {
    expect(REQUIRED_ENV).toEqual(["WORKER_IMAGE_URI", "BUDGET_ALERT_EMAIL", "GITHUB_REPOSITORY"]);
  });
});

describe("the Booth OIDC role (audit finding 1, ADR 0003)", () => {
  const VERCEL = { VERCEL_TEAM_SLUG: "acme-team", VERCEL_PROJECT_NAME: "ghost-booth" };

  function boothAccess(): Template {
    const app = buildApp(config, { ...CONTEXT, ...VERCEL });
    return Template.fromStack(app.node.findChild("GhostNarratorBoothAccess") as cdk.Stack);
  }

  type Statement = { Action: string | string[]; Resource: unknown; Condition?: unknown };
  function roleStatements(template: Template): Statement[] {
    return Object.values(template.findResources("AWS::IAM::Policy")).flatMap(
      (p) =>
        (p as { Properties: { PolicyDocument: { Statement: Statement[] } } }).Properties
          .PolicyDocument.Statement,
    );
  }

  it("makes no Booth role when the Vercel context is not set", () => {
    const app = buildApp(config, CONTEXT);
    expect(app.node.tryFindChild("GhostNarratorBoothAccess")).toBeUndefined();
  });

  it("trusts only the production environment of one Vercel project with the STS audience", () => {
    const template = boothAccess();
    template.hasResourceProperties("AWS::IAM::OIDCProvider", {
      Url: "https://oidc.vercel.com/acme-team",
      ClientIdList: ["sts.amazonaws.com"],
    });
    template.hasResourceProperties("AWS::IAM::Role", {
      MaxSessionDuration: 3600,
      AssumeRolePolicyDocument: {
        Statement: [
          Match.objectLike({
            Action: "sts:AssumeRoleWithWebIdentity",
            Condition: {
              StringEquals: {
                "oidc.vercel.com/acme-team:aud": "sts.amazonaws.com",
                "oidc.vercel.com/acme-team:sub":
                  "owner:acme-team:project:ghost-booth:environment:production",
              },
            },
          }),
        ],
      },
    });
  });

  it("grants exactly the table, bucket prefix and worker actions, with no wildcard action or resource", () => {
    const statements = roleStatements(boothAccess());
    const actions = statements.flatMap((s) => (Array.isArray(s.Action) ? s.Action : [s.Action]));
    expect([...actions].sort()).toEqual(
      [
        "dynamodb:DeleteItem",
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:Query",
        "dynamodb:UpdateItem",
        "lambda:InvokeFunction",
        "s3:DeleteObject",
        "s3:GetObject",
        "s3:ListBucket",
        "s3:PutObject",
      ].sort(),
    );
    for (const action of actions) expect(action).not.toContain("*");
    const resources = JSON.stringify(statements.map((s) => s.Resource));
    expect(resources).not.toMatch(/"\*"/);
    for (const prefix of ["projects/", "audio/", "keyframes/", "frames/", "cache/", "artifacts/"]) {
      expect(resources).toContain(`/${prefix}*`);
    }
  });

  it("outputs the role ARN for AWS_ROLE_ARN", () => {
    boothAccess().hasOutput("BoothRoleArn", {});
  });
});

describe("readVercelContext", () => {
  const read = (values: Record<string, unknown>) => () => readVercelContext((key) => values[key]);

  it("returns nothing when neither key is set", () => {
    expect(read({})()).toBeUndefined();
  });

  it("returns both trimmed slugs when both are set", () => {
    expect(read({ VERCEL_TEAM_SLUG: " acme ", VERCEL_PROJECT_NAME: "booth" })()).toEqual({
      teamSlug: "acme",
      projectName: "booth",
    });
  });

  it("refuses one key alone or a value that is not a slug, naming the key and no value", () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ VERCEL_TEAM_SLUG: "acme" }, "VERCEL_PROJECT_NAME"],
      [{ VERCEL_PROJECT_NAME: "booth" }, "VERCEL_TEAM_SLUG"],
      [{ VERCEL_TEAM_SLUG: "Acme:Team*", VERCEL_PROJECT_NAME: "booth" }, "VERCEL_TEAM_SLUG"],
      [{ VERCEL_TEAM_SLUG: "acme", VERCEL_PROJECT_NAME: "x/../y" }, "VERCEL_PROJECT_NAME"],
    ];
    for (const [values, key] of cases) {
      let message = "";
      try {
        read(values)();
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain(key);
      expect(message).not.toContain("Acme:Team*");
      expect(message).not.toContain("x/../y");
    }
  });
});

describe("worker invoke settings (audit finding 8)", () => {
  const workerTemplate = (context: Record<string, string> = {}): Template => {
    const app = buildApp(config, { ...CONTEXT, ...context });
    return Template.fromStack(app.node.findChild("GhostNarratorWorker") as cdk.Stack);
  };

  it("runs on x86_64 with 2048 MB of scratch space and no reserved concurrency by default", () => {
    const template = workerTemplate();
    template.hasResourceProperties("AWS::Lambda::Function", {
      Architectures: ["x86_64"],
      EphemeralStorage: { Size: 2048 },
      ReservedConcurrentExecutions: Match.absent(),
    });
  });

  it("reserves the given concurrency when WORKER_RESERVED_CONCURRENCY is set", () => {
    workerTemplate({ WORKER_RESERVED_CONCURRENCY: "3" }).hasResourceProperties(
      "AWS::Lambda::Function",
      { ReservedConcurrentExecutions: 3 },
    );
  });

  it("never retries a failed async run and sends the event to an encrypted queue", () => {
    const template = workerTemplate();
    const [queueId] = Object.keys(template.findResources("AWS::SQS::Queue"));
    template.hasResourceProperties("AWS::SQS::Queue", { SqsManagedSseEnabled: true });
    template.hasResourceProperties("AWS::Lambda::EventInvokeConfig", {
      Qualifier: "$LATEST",
      MaximumRetryAttempts: 0,
      MaximumEventAgeInSeconds: 60,
      DestinationConfig: { OnFailure: { Destination: { "Fn::GetAtt": [queueId, "Arn"] } } },
    });
    template.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith(["sqs:SendMessage"]),
            Resource: { "Fn::GetAtt": [queueId, "Arn"] },
          }),
        ]),
      },
    });
  });

  it("refuses a reserved concurrency that is not a whole number from 1 to 100", () => {
    for (const bad of ["0", "101", "-1", "2.5", "many", ""]) {
      expect(() => readWorkerReservedConcurrency(() => bad)).toThrow(/WORKER_RESERVED_CONCURRENCY/);
    }
    expect(readWorkerReservedConcurrency(() => undefined)).toBeUndefined();
    expect(readWorkerReservedConcurrency(() => " 10 ")).toBe(10);
  });
});

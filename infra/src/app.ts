import * as cdk from "aws-cdk-lib";
import {
  readBoothOrigins,
  readBoothRoleName,
  readVercelContext,
  readWorkerContext,
  readWorkerReservedConcurrency,
  type InfraConfig,
} from "./config.ts";
import { BoothAccessStack } from "./stacks/booth-access-stack.ts";
import { BudgetStack } from "./stacks/budget-stack.ts";
import { DataStack } from "./stacks/data-stack.ts";
import { DeployStack } from "./stacks/deploy-stack.ts";
import { StorageStack } from "./stacks/storage-stack.ts";
import { WorkerStack } from "./stacks/worker-stack.ts";

/**
 * Builds every stack. Nothing is deployed here: the caller decides whether to synth or deploy.
 * `context` is for tests. The CLI passes context through `cdk synth -c`. A missing BEDROCK_MODEL_ID or
 * POLLY_VOICE_IDS makes this function throw, so synth fails with the name of the key.
 */
export function buildApp(
  config: InfraConfig,
  context: Readonly<Record<string, string>> = {},
): cdk.App {
  const app = new cdk.App({ context });
  const workerContext = readWorkerContext((key) => app.node.tryGetContext(key));
  const boothRoleName = readBoothRoleName((key) => app.node.tryGetContext(key));
  const boothOrigins = readBoothOrigins((key) => app.node.tryGetContext(key));
  const vercel = readVercelContext((key) => app.node.tryGetContext(key));
  const reservedConcurrency = readWorkerReservedConcurrency((key) => app.node.tryGetContext(key));

  const storage = new StorageStack(app, "GhostNarratorStorage", { boothOrigins });
  const data = new DataStack(app, "GhostNarratorData");
  const worker = new WorkerStack(app, "GhostNarratorWorker", {
    bucket: storage.bucket,
    table: data.table,
    imageUri: config.workerImageUri,
    modelId: workerContext.modelId,
    voiceIds: workerContext.voiceIds,
    ...(boothRoleName === undefined ? {} : { boothRoleName }),
    ...(reservedConcurrency === undefined ? {} : { reservedConcurrency }),
  });
  if (vercel !== undefined) {
    new BoothAccessStack(app, "GhostNarratorBoothAccess", {
      bucket: storage.bucket,
      table: data.table,
      workerFunctionArn: worker.functionArn,
      vercelTeamSlug: vercel.teamSlug,
      vercelProjectName: vercel.projectName,
    });
  }
  new DeployStack(app, "GhostNarratorDeploy", {
    githubRepository: config.githubRepository,
    workerFunctionArn: worker.functionArn,
    workerImageUri: config.workerImageUri,
  });
  new BudgetStack(app, "GhostNarratorBudgets", { alertEmail: config.budgetAlertEmail });

  return app;
}

import * as cdk from "aws-cdk-lib";
import type { InfraConfig } from "./config.ts";
import { BudgetStack } from "./stacks/budget-stack.ts";
import { DataStack } from "./stacks/data-stack.ts";
import { DeployStack } from "./stacks/deploy-stack.ts";
import { StorageStack } from "./stacks/storage-stack.ts";
import { WorkerStack } from "./stacks/worker-stack.ts";

/** Builds every stack. Nothing is deployed here: the caller decides whether to synth or deploy. */
export function buildApp(config: InfraConfig): cdk.App {
  const app = new cdk.App();

  const storage = new StorageStack(app, "GhostNarratorStorage");
  const data = new DataStack(app, "GhostNarratorData");
  const worker = new WorkerStack(app, "GhostNarratorWorker", {
    bucket: storage.bucket,
    table: data.table,
    imageUri: config.workerImageUri,
  });
  new DeployStack(app, "GhostNarratorDeploy", {
    githubRepository: config.githubRepository,
    workerFunctionArn: worker.functionArn,
  });
  new BudgetStack(app, "GhostNarratorBudgets", { alertEmail: config.budgetAlertEmail });

  return app;
}

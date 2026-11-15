import * as cdk from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import type { Construct } from "constructs";

export const GITHUB_OIDC_URL = "https://token.actions.githubusercontent.com";

/** Only pushes to the default branch may assume the deploy role. */
export const DEPLOY_BRANCH_REF = "refs/heads/main";

export type DeployStackProps = cdk.StackProps & {
  readonly githubRepository: string;
  readonly workerFunctionArn: string;
};

/**
 * GitHub OIDC trust with one deploy role for the worker function. The role may only update that
 * function's code. No access keys are created.
 */
export class DeployStack extends cdk.Stack {
  readonly workerDeployRole: iam.Role;

  constructor(scope: Construct, id: string, props: DeployStackProps) {
    super(scope, id, props);

    const provider = new iam.OpenIdConnectProvider(this, "GitHubOidcProvider", {
      url: GITHUB_OIDC_URL,
      clientIds: ["sts.amazonaws.com"],
    });

    this.workerDeployRole = new iam.Role(this, "WorkerDeployRole", {
      assumedBy: new iam.FederatedPrincipal(
        provider.openIdConnectProviderArn,
        {
          StringEquals: {
            "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
            "token.actions.githubusercontent.com:sub": `repo:${props.githubRepository}:ref:${DEPLOY_BRANCH_REF}`,
          },
        },
        "sts:AssumeRoleWithWebIdentity",
      ),
      maxSessionDuration: cdk.Duration.hours(1),
    });

    this.workerDeployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ["lambda:UpdateFunctionCode", "lambda:GetFunction"],
        resources: [props.workerFunctionArn],
      }),
    );
  }
}

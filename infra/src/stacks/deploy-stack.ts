import * as cdk from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import type { Construct } from "constructs";

export const GITHUB_OIDC_URL = "https://token.actions.githubusercontent.com";

/** Only pushes to the default branch may assume the deploy role. */
export const DEPLOY_BRANCH_REF = "refs/heads/main";

export type DeployStackProps = cdk.StackProps & {
  readonly githubRepository: string;
  readonly workerFunctionArn: string;
  /** WORKER_IMAGE_URI. Names the ECR repository the deploy role may push to. */
  readonly workerImageUri: string;
  /**
   * Optional ARN of an existing GitHub OIDC provider, from the GITHUB_OIDC_PROVIDER_ARN CDK context
   * key. When set, the provider is imported and no second one is created: AWS allows only one
   * provider per URL in an account, and a duplicate fails the deploy (audit finding 6).
   */
  readonly githubOidcProviderArn?: string;
};

const ECR_IMAGE_URI =
  /^[^./]+\.dkr\.ecr\.([a-z0-9-]+)\.amazonaws\.com(?:\.cn)?\/([a-z0-9][a-z0-9._/-]*)(?::[\w.-]+|@sha256:[a-f0-9]{64})$/;

/**
 * The region and repository name of a private ECR image URI, or null when the URI is not one. The
 * deploy role is granted push only on that repository, in this stack's account.
 */
export function ecrRepositoryOf(imageUri: string): { region: string; name: string } | null {
  const match = ECR_IMAGE_URI.exec(imageUri);
  if (match === null) return null;
  return { region: match[1] as string, name: match[2] as string };
}

/**
 * GitHub OIDC trust with one deploy role for the worker function. The role may only update that
 * function's code. No access keys are created.
 */
export class DeployStack extends cdk.Stack {
  readonly workerDeployRole: iam.Role;

  constructor(scope: Construct, id: string, props: DeployStackProps) {
    super(scope, id, props);

    // Import the account's existing provider when the owner supplies its ARN; otherwise create one.
    // `openIdConnectProviderArn` works the same for an imported provider and a newly created one.
    const provider =
      props.githubOidcProviderArn === undefined
        ? new iam.OpenIdConnectProvider(this, "GitHubOidcProvider", {
            url: GITHUB_OIDC_URL,
            clientIds: ["sts.amazonaws.com"],
          })
        : iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
            this,
            "GitHubOidcProvider",
            props.githubOidcProviderArn,
          );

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

    // The manual deploy workflow (.github/workflows/deploy-worker.yml) pushes the image before it
    // updates the function. Push and read go to the one worker repository. GetAuthorizationToken
    // takes no resource ARN, so it is the only statement on "*".
    const repository = ecrRepositoryOf(props.workerImageUri);
    if (repository === null) {
      throw new Error(
        "WORKER_IMAGE_URI is not a private ECR image URI (<account>.dkr.ecr.<region>.amazonaws.com/<name>:<tag>).",
      );
    }
    this.workerDeployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: [
          "ecr:BatchCheckLayerAvailability",
          "ecr:BatchGetImage",
          "ecr:CompleteLayerUpload",
          "ecr:GetDownloadUrlForLayer",
          "ecr:InitiateLayerUpload",
          "ecr:PutImage",
          "ecr:UploadLayerPart",
        ],
        resources: [
          `arn:${this.partition}:ecr:${repository.region}:${this.account}:repository/${repository.name}`,
        ],
      }),
    );
    this.workerDeployRole.addToPolicy(
      new iam.PolicyStatement({ actions: ["ecr:GetAuthorizationToken"], resources: ["*"] }),
    );
  }
}

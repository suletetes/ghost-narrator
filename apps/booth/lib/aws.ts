import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";

/** The options every Booth AWS client is built with: the region and, on Vercel, the OIDC role. */
export interface AwsClientConfig {
  region?: string;
  credentials?: ReturnType<typeof awsCredentialsProvider>;
}

/**
 * Client options for the Booth's DynamoDB, S3 and Lambda clients (audit finding 1, ADR 0003).
 *
 * When `AWS_ROLE_ARN` is set, the Booth exchanges the Vercel OIDC token for short-lived credentials
 * of that role (AssumeRoleWithWebIdentity), so no access key is stored anywhere. Without it the SDK
 * default chain is used, which is what local runs with the owner's own profile need.
 *
 * `AWS_REGION` must be set on Vercel to the region of the stacks. Vercel otherwise sets it to the
 * function's region, which can differ (Vercel docs, "Connect to Amazon Web Services").
 */
export function awsClientConfig(
  env: Record<string, string | undefined> = process.env,
): AwsClientConfig {
  const region = env.AWS_REGION?.trim();
  const roleArn = env.AWS_ROLE_ARN?.trim();
  return {
    ...(region ? { region } : {}),
    ...(roleArn
      ? {
          credentials: awsCredentialsProvider({
            roleArn,
            audience: "sts.amazonaws.com",
          }),
        }
      : {}),
  };
}

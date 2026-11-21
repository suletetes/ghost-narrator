/** Deploy-time settings. Values come from the environment and are never written into the repo. */
export type InfraConfig = {
  /** Container image URI for the worker Lambda (planner decision 11). */
  readonly workerImageUri: string;
  /** Email address that receives the AWS Budgets alerts. */
  readonly budgetAlertEmail: string;
  /** GitHub repository allowed to assume the deploy role, as owner/name. */
  readonly githubRepository: string;
};

export const REQUIRED_ENV = [
  "WORKER_IMAGE_URI",
  "BUDGET_ALERT_EMAIL",
  "GITHUB_REPOSITORY",
] as const;

/**
 * Worker settings passed as CDK context at synth time (for example `cdk synth -c BEDROCK_MODEL_ID=...`).
 * They have no defaults. The owner's deploy config supplies the values.
 */
export type WorkerContext = {
  /** Model id the worker calls through Bedrock (REQ-DRF-003). */
  readonly modelId: string;
  /**
   * Neural Polly voice ids the worker may use, from POLLY_VOICE_IDS (A-12). This is an application
   * allowlist, not an IAM one: Polly actions take no resource ARN, so the IAM grant must stay `*` on
   * the resource. The worker enforces the list in process (worker/src/measure/types.ts
   * validateMeasureInput) before calling Polly. Keep the ids out of policies and synth output.
   */
  readonly voiceIds: readonly string[];
};

export const WORKER_CONTEXT_KEYS = ["BEDROCK_MODEL_ID", "POLLY_VOICE_IDS"] as const;

/**
 * Reads the worker context keys with the given lookup (CDK `tryGetContext` in production). A missing
 * or empty key throws, and the message names the key, never a value.
 */
export function readWorkerContext(get: (key: string) => unknown): WorkerContext {
  const text = (key: string): string => {
    const value = get(key);
    if (typeof value !== "string" || value.trim() === "") {
      throw new Error(
        `CDK context ${key} is not set. Pass it at synth time with -c ${key}=<value>. No default is used.`,
      );
    }
    return value.trim();
  };
  const modelId = text("BEDROCK_MODEL_ID");
  const voiceIds = text("POLLY_VOICE_IDS")
    .split(",")
    .map((voice) => voice.trim())
    .filter((voice) => voice !== "");
  if (voiceIds.length === 0) {
    throw new Error(
      "CDK context POLLY_VOICE_IDS lists no voice. Pass a comma separated list with -c POLLY_VOICE_IDS=<value>.",
    );
  }
  return { modelId, voiceIds };
}

const ROLE_NAME = /^[A-Za-z0-9+=,.@_-]{1,64}$/;

/** The safe default for a worker that spends on Bedrock, Polly and ffmpeg CPU per concurrent run. */
export const DEFAULT_WORKER_RESERVED_CONCURRENCY = 2;

const CONCURRENCY_OPT_OUT = /^(none|off|unlimited)$/i;

/**
 * Reads the optional CDK context key WORKER_RESERVED_CONCURRENCY. Unset means the safe default of 2,
 * which caps parallel runs and therefore spend per minute (audit finding 5). An owner on a new
 * account with too small a Lambda concurrency limit can opt out explicitly with `none`. A bad value
 * stops the synth, and the message names the key, never a value.
 */
export function readWorkerReservedConcurrency(get: (key: string) => unknown): number | undefined {
  const value = get("WORKER_RESERVED_CONCURRENCY");
  if (value === undefined) return DEFAULT_WORKER_RESERVED_CONCURRENCY;
  const text = typeof value === "number" ? String(value) : value;
  if (typeof text !== "string") {
    throw new Error(
      "CDK context WORKER_RESERVED_CONCURRENCY must be a whole number from 1 to 100, or `none` to opt out. Pass it with -c WORKER_RESERVED_CONCURRENCY=<n|none>.",
    );
  }
  const trimmed = text.trim();
  if (CONCURRENCY_OPT_OUT.test(trimmed)) return undefined;
  if (!/^\d{1,3}$/.test(trimmed)) {
    throw new Error(
      "CDK context WORKER_RESERVED_CONCURRENCY must be a whole number from 1 to 100, or `none` to opt out. Pass it with -c WORKER_RESERVED_CONCURRENCY=<n|none>.",
    );
  }
  const count = Number(trimmed);
  if (count < 1 || count > 100) {
    throw new Error(
      "CDK context WORKER_RESERVED_CONCURRENCY must be a whole number from 1 to 100, or `none` to opt out. Pass it with -c WORKER_RESERVED_CONCURRENCY=<n|none>.",
    );
  }
  return count;
}

/**
 * Reads the optional CDK context key BOOTH_ROLE_NAME, the existing IAM role the Booth runs as. Unset
 * means no Booth grant is made. A value that is not an IAM role name stops the synth, and the message
 * names the key, never a value.
 */
export function readBoothRoleName(get: (key: string) => unknown): string | undefined {
  const value = get("BOOTH_ROLE_NAME");
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !ROLE_NAME.test(value.trim())) {
    throw new Error(
      "CDK context BOOTH_ROLE_NAME is not an IAM role name. Pass it with -c BOOTH_ROLE_NAME=<name>.",
    );
  }
  return value.trim();
}

const ORIGIN = /^(https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*|http:\/\/localhost)(:\d{1,5})?$/;

export type DeployStage = "local" | "production";

/** Unset means production, so a plaintext origin can never reach a deployed CORS rule by default. */
export const DEFAULT_DEPLOY_STAGE: DeployStage = "production";

/** Reads the optional CDK context key STAGE, which decides whether a localhost http origin is allowed. */
export function readDeployStage(get: (key: string) => unknown): DeployStage {
  const value = get("STAGE");
  if (value === undefined) return DEFAULT_DEPLOY_STAGE;
  if (value !== "local" && value !== "production") {
    throw new Error(
      "CDK context STAGE must be `local` or `production`. Pass it with -c STAGE=<stage>.",
    );
  }
  return value;
}

/**
 * Reads the optional CDK context key BOOTH_ORIGINS, a comma separated list of the origins that may send a
 * browser PUT or GET to the media bucket. Unset means no CORS rule is made. Each origin must be https, or
 * http://localhost only when stage is local, with no path and no wildcard. A bad value stops the synth
 * and the message names the key, never a value.
 */
export function readBoothOrigins(
  get: (key: string) => unknown,
  stage: DeployStage = DEFAULT_DEPLOY_STAGE,
): readonly string[] {
  const value = get("BOOTH_ORIGINS");
  if (value === undefined) return [];
  if (typeof value !== "string") {
    throw new Error(
      "CDK context BOOTH_ORIGINS is not a list of origins. Pass it with -c BOOTH_ORIGINS=<origin,origin>.",
    );
  }
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin !== "");
  if (origins.length === 0 || origins.some((origin) => !ORIGIN.test(origin))) {
    throw new Error(
      "CDK context BOOTH_ORIGINS must list origins such as https://example.com, with no path and no wildcard.",
    );
  }
  if (stage !== "local" && origins.some((origin) => origin.startsWith("http://"))) {
    throw new Error(
      "CDK context BOOTH_ORIGINS must use https unless STAGE is `local`; plaintext http is only allowed for localhost in a local stage.",
    );
  }
  return [...new Set(origins)];
}

const AWS_REGION = /^[a-z]{2}(-gov)?-[a-z]+-\d+$/;

/**
 * Reads the optional CDK context key BEDROCK_INFERENCE_REGIONS, the comma separated destination
 * regions of a cross-region inference profile. Unset means the documented geography map is used.
 * A bad value stops the synth and names the key, never a value.
 */
export function readBedrockInferenceRegions(
  get: (key: string) => unknown,
): readonly string[] | undefined {
  const value = get("BEDROCK_INFERENCE_REGIONS");
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new Error(
      "CDK context BEDROCK_INFERENCE_REGIONS is not a list of regions. Pass it with -c BEDROCK_INFERENCE_REGIONS=<region,region>.",
    );
  }
  const regions = value
    .split(",")
    .map((region) => region.trim())
    .filter((region) => region !== "");
  if (regions.length === 0 || regions.some((region) => !AWS_REGION.test(region))) {
    throw new Error(
      "CDK context BEDROCK_INFERENCE_REGIONS must list AWS region names such as us-east-1,eu-west-1.",
    );
  }
  return [...new Set(regions)];
}

const OIDC_PROVIDER_ARN = /^arn:[a-z0-9-]+:iam::\d{12}:oidc-provider\/[^/\s]+$/;

/**
 * Reads the optional CDK context key GITHUB_OIDC_PROVIDER_ARN, the ARN of an existing provider.
 * Unset means the stack creates one. A bad value stops the synth and names the key, never a value.
 */
export function readGitHubOidcProviderArn(get: (key: string) => unknown): string | undefined {
  const value = get("GITHUB_OIDC_PROVIDER_ARN");
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !OIDC_PROVIDER_ARN.test(value.trim())) {
    throw new Error(
      "CDK context GITHUB_OIDC_PROVIDER_ARN must be an IAM OIDC provider ARN. Pass it with -c GITHUB_OIDC_PROVIDER_ARN=<arn>.",
    );
  }
  return value.trim();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const IMAGE_URI = /^\S+$/;

/**
 * Reads the required names from the environment. Errors name the variable, never its value.
 */
export function readConfig(env: Readonly<Record<string, string | undefined>>): InfraConfig {
  const missing = REQUIRED_ENV.filter((name) => (env[name] ?? "").trim() === "");
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  const workerImageUri = env.WORKER_IMAGE_URI ?? "";
  const budgetAlertEmail = env.BUDGET_ALERT_EMAIL ?? "";
  const githubRepository = env.GITHUB_REPOSITORY ?? "";
  if (!IMAGE_URI.test(workerImageUri)) {
    throw new Error("WORKER_IMAGE_URI must not contain whitespace");
  }
  if (!EMAIL.test(budgetAlertEmail)) {
    throw new Error("BUDGET_ALERT_EMAIL is not an email address");
  }
  if (!REPOSITORY.test(githubRepository)) {
    throw new Error("GITHUB_REPOSITORY must have the form owner/name");
  }
  return { workerImageUri, budgetAlertEmail, githubRepository };
}

const VERCEL_SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

/**
 * Reads the optional CDK context keys VERCEL_TEAM_SLUG and VERCEL_PROJECT_NAME. Both set means the
 * Booth OIDC role is made. Neither set means it is not. One without the other, or a value that is
 * not a Vercel slug, stops the synth, and the message names the key, never a value.
 */
export function readVercelContext(
  get: (key: string) => unknown,
): { teamSlug: string; projectName: string } | undefined {
  const team = get("VERCEL_TEAM_SLUG");
  const project = get("VERCEL_PROJECT_NAME");
  if (team === undefined && project === undefined) return undefined;
  for (const [key, value] of [
    ["VERCEL_TEAM_SLUG", team],
    ["VERCEL_PROJECT_NAME", project],
  ] as const) {
    if (typeof value !== "string" || !VERCEL_SLUG.test(value.trim())) {
      throw new Error(
        `CDK context ${key} is missing or not a Vercel slug. Pass both VERCEL_TEAM_SLUG and VERCEL_PROJECT_NAME with -c.`,
      );
    }
  }
  return { teamSlug: (team as string).trim(), projectName: (project as string).trim() };
}

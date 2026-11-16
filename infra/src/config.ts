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
  /** Neural Polly voice ids the worker may use, from POLLY_VOICE_IDS (A-12). */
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

/**
 * Reads the optional CDK context key WORKER_RESERVED_CONCURRENCY, a whole number from 1 to 100. Unset
 * means no reservation, because a new account may have too small a concurrency limit to reserve any
 * (audit finding 8). A bad value stops the synth, and the message names the key, never a value.
 */
export function readWorkerReservedConcurrency(get: (key: string) => unknown): number | undefined {
  const value = get("WORKER_RESERVED_CONCURRENCY");
  if (value === undefined) return undefined;
  const text = typeof value === "number" ? String(value) : value;
  if (typeof text !== "string" || !/^\d{1,3}$/.test(text.trim())) {
    throw new Error(
      "CDK context WORKER_RESERVED_CONCURRENCY must be a whole number from 1 to 100. Pass it with -c WORKER_RESERVED_CONCURRENCY=<n>.",
    );
  }
  const count = Number(text.trim());
  if (count < 1 || count > 100) {
    throw new Error(
      "CDK context WORKER_RESERVED_CONCURRENCY must be a whole number from 1 to 100. Pass it with -c WORKER_RESERVED_CONCURRENCY=<n>.",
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

/**
 * Reads the optional CDK context key BOOTH_ORIGINS, a comma separated list of the origins that may send a
 * browser PUT or GET to the media bucket. Unset means no CORS rule is made. Each origin must be https, or
 * http://localhost, with no path and no wildcard. A bad value stops the synth and the message names the
 * key, never a value.
 */
export function readBoothOrigins(get: (key: string) => unknown): readonly string[] {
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
  return [...new Set(origins)];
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

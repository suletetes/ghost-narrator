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

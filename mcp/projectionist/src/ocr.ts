import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import {
  BedrockDrafter,
  converseClientFrom,
  modelIdFromEnv,
  type CardReader,
} from "@ghost-narrator/worker";
import { FRAME_ROOT } from "./tools/extractFrames";

/** Provider name written into each card result when OCR runs (projectionist-mcp design 5). */
export const OCR_PROVIDER = "bedrock";

/** Environment variables that name a credential source the AWS SDK reads. Only names are checked. */
const CREDENTIAL_VARIABLES = [
  "AWS_ACCESS_KEY_ID",
  "AWS_PROFILE",
  "AWS_WEB_IDENTITY_TOKEN_FILE",
  "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI",
  "AWS_CONTAINER_CREDENTIALS_FULL_URI",
];

/**
 * True when BEDROCK_MODEL_ID is set and the environment names an AWS credential source. An instance
 * role that the environment does not name is not detected, so OCR stays off in that case.
 */
export function ocrConfigured(env: NodeJS.ProcessEnv): boolean {
  if (!modelIdFromEnv(env).ok) return false;
  return CREDENTIAL_VARIABLES.some((name) => (env[name] ?? "").trim() !== "");
}

/**
 * Builds the title-card reader from the environment. Returns undefined when OCR is not configured,
 * so the server makes no network call (AC-MCP-13). Frame references are relative to the output
 * folder under the working directory.
 */
export function cardReaderFromEnv(env: NodeJS.ProcessEnv, workdir: string): CardReader | undefined {
  if (!ocrConfigured(env)) return undefined;
  const model = modelIdFromEnv(env);
  if (!model.ok) return undefined;
  return new BedrockDrafter({
    modelId: model.value,
    client: converseClientFrom(new BedrockRuntimeClient({})),
    loadImage: (ref) => readFile(join(workdir, FRAME_ROOT, ref)),
  });
}

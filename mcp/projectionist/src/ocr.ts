import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { err, type Result } from "@ghost-narrator/core";
import {
  BedrockDrafter,
  converseClientFrom,
  modelIdFromEnv,
  type ConverseClient,
  type ImageRef,
} from "@ghost-narrator/worker";
import { FRAME_ROOT } from "./tools/extractFrames";

/** Provider name written into each card result when OCR runs (projectionist-mcp design 5). */
export const OCR_PROVIDER = "bedrock";

/**
 * A card reader that accepts the tool call's abort signal. A `CardReader` from the worker, whose
 * `readCard` takes only a frame, is assignable to this type; fakes in tests need no signal handling.
 */
export interface SignalAwareCardReader {
  readCard(frame: ImageRef, signal?: AbortSignal): Promise<Result<{ text: string }>>;
}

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
 * Joins signals so an abort on any input aborts the combined signal. Listeners are removed by
 * `dispose` so a long-lived reader does not accumulate them across calls.
 */
function combineSignals(signals: readonly (AbortSignal | undefined)[]): {
  signal: AbortSignal;
  dispose: () => void;
} {
  const controller = new AbortController();
  const remove: Array<() => void> = [];
  for (const input of signals) {
    if (input === undefined) continue;
    if (input.aborted) {
      controller.abort();
      break;
    }
    const onAbort = () => controller.abort();
    input.addEventListener("abort", onAbort, { once: true });
    remove.push(() => input.removeEventListener("abort", onAbort));
  }
  return {
    signal: controller.signal,
    dispose: () => {
      for (const off of remove) off();
    },
  };
}

/**
 * Builds the title-card reader from the environment. Returns undefined when OCR is not configured,
 * so the server makes no network call (AC-MCP-13). Frame references are relative to the output
 * folder under the working directory.
 *
 * The returned reader passes the tool call's signal down to the Bedrock Converse request, so a
 * deadline reached mid-read aborts the paid request instead of leaving it running (F25). The
 * `clientFactory` seam lets tests supply a fake ConverseClient; production uses the AWS SDK.
 */
export function cardReaderFromEnv(
  env: NodeJS.ProcessEnv,
  workdir: string,
  clientFactory: () => ConverseClient = () => converseClientFrom(new BedrockRuntimeClient({})),
): SignalAwareCardReader | undefined {
  if (!ocrConfigured(env)) return undefined;
  const model = modelIdFromEnv(env);
  if (!model.ok) return undefined;
  const inner = clientFactory();

  return {
    async readCard(ref, signal) {
      const external = combineSignals([signal]);
      // The BedrockDrafter makes its own controller and hands its signal to `converse`. Join it
      // with the tool signal here so an abort on either one reaches the SDK's abortSignal.
      const client: ConverseClient = {
        converse(input, options) {
          const joined = combineSignals([options.signal, external.signal]);
          return inner.converse(input, { signal: joined.signal }).finally(() => joined.dispose());
        },
      };
      const drafter = new BedrockDrafter({
        modelId: model.value,
        client,
        loadImage: (imageRef) => readFile(join(workdir, FRAME_ROOT, imageRef)),
      });
      try {
        const answer = await drafter.readCard(ref);
        if (signal?.aborted) {
          return err("E_VISION_UNAVAILABLE", "The title-card read was cancelled.");
        }
        return answer;
      } finally {
        external.dispose();
      }
    },
  };
}

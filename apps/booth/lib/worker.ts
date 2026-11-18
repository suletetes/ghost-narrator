import { awsClientConfig } from "./aws";
import { e2eEnabled } from "./e2e";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { err, ok } from "@ghost-narrator/core";
import type { ErrorCode, Result } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";
import { STATUS_BY_CODE } from "./http";

/**
 * Calls the Worker and waits for its reply. The synchronous events are `mix` (the audio mix) and
 * `shorten` (a shorter draft). The analysis run is asynchronous and uses `lib/analysis.ts`.
 */
export interface WorkerCaller {
  /** `failure` is the code returned when the Worker cannot be reached or stops. The default is E_VISION_UNAVAILABLE. */
  call(payload: Record<string, unknown>, failure?: ErrorCode): Promise<Result<unknown>>;
}

/** Caller used when WORKER_FUNCTION_NAME is unset. It makes no call. */
export function unconfiguredWorker(): WorkerCaller {
  return {
    async call() {
      return err("E_VISION_UNAVAILABLE", "The worker is not configured on this server.");
    },
  };
}

function isErrorCode(code: string): code is ErrorCode {
  return Object.hasOwn(STATUS_BY_CODE, code);
}

/**
 * Reads the reply the Worker returns: `{ ok: true, value }` or `{ ok: false, error }`. A coded error
 * the Booth does not define returns `failure`.
 */
export function replyResult(
  payload: Uint8Array | undefined,
  failure: ErrorCode = "E_VISION_UNAVAILABLE",
): Result<unknown> {
  const text = payload ? new TextDecoder().decode(payload) : "";
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return err("E_VISION_UNAVAILABLE", "The worker sent a reply that could not be read.");
  }
  if (typeof body !== "object" || body === null) {
    return err("E_VISION_UNAVAILABLE", "The worker sent a reply that could not be read.");
  }
  const reply = body as {
    ok?: unknown;
    value?: unknown;
    error?: { code?: unknown; message?: unknown };
  };
  if (reply.ok === true) return ok(reply.value);
  const code = reply.error?.code;
  const message = reply.error?.message;
  if (typeof code === "string" && code.startsWith("E_") && typeof message === "string") {
    return err(isErrorCode(code) ? code : failure, message);
  }
  return err("E_VISION_UNAVAILABLE", "The worker sent a reply that could not be read.");
}

/**
 * Longest wait for one synchronous worker call. It is below the 300 s function limit of the routes
 * that call the worker (`maxDuration` in their route files, the Vercel Hobby maximum), so the route
 * still answers with a coded error before the platform ends it.
 */
export const WORKER_CALL_TIMEOUT_MS = 280_000;

/**
 * Invokes the Worker Lambda with RequestResponse, so the reply comes back in the request. A failed
 * invocation (an exception in the Worker), a call past `timeoutMs` and an unreadable reply are
 * reported as coded errors.
 */
export function lambdaCaller(
  client: Pick<LambdaClient, "send">,
  functionName: string,
  timeoutMs: number = WORKER_CALL_TIMEOUT_MS,
): WorkerCaller {
  return {
    async call(payload, failure: ErrorCode = "E_VISION_UNAVAILABLE") {
      let reply;
      const signal = AbortSignal.timeout(timeoutMs);
      try {
        reply = await client.send(
          new InvokeCommand({
            FunctionName: functionName,
            InvocationType: "RequestResponse",
            Payload: new TextEncoder().encode(JSON.stringify(payload)),
          }),
          { abortSignal: signal },
        );
      } catch {
        if (signal.aborted) {
          return err(failure, "The worker took too long to answer. Try again.");
        }
        return err(failure, "The worker could not be reached. Try again.");
      }
      if (reply.FunctionError) {
        return err(failure, "The worker stopped before it finished. Try again.");
      }
      return replyResult(reply.Payload, failure);
    },
  };
}

/**
 * Local worker for Playwright. It answers the three synchronous events the Booth sends, with values
 * computed the same way the real worker computes them, so the caller's validation accepts them. No
 * Lambda is invoked and no audio is rendered.
 */
export function e2eWorker(): WorkerCaller {
  return {
    async call(payload) {
      const projectId = typeof payload.projectId === "string" ? payload.projectId : "";
      const kind = payload.kind;
      if (kind === "measure") {
        const text = typeof payload.text === "string" ? payload.text : "";
        const voiceId = typeof payload.voiceId === "string" ? payload.voiceId : "";
        const rate = typeof payload.rate === "number" ? payload.rate : 1;
        const measuredHash = hashMeasurement(text, voiceId, rate);
        return ok({
          durationMs: 900,
          key: `audio/${projectId}/${String(payload.cueId ?? "")}/${measuredHash}.mp3`,
          measuredHash,
        });
      }
      if (kind === "mix") {
        return ok({ key: `projects/${projectId}/exports/export.mix.m4a` });
      }
      if (kind === "shorten") {
        return ok({
          id: `short-${String(payload.cueId ?? "")}`,
          shotId: "shot-1",
          text: "A shorter description.",
          status: "draft",
          anchor: 1000,
          duration: 600,
          source: "shot",
          version: 1,
          replacesCueId: payload.cueId,
        });
      }
      return ok({});
    },
  };
}

/** The Worker caller for this server, or null when WORKER_FUNCTION_NAME is unset. */
export function workerFromEnv(
  env: Record<string, string | undefined> = process.env,
): WorkerCaller | null {
  if (e2eEnabled(env)) return e2eWorker();
  const name = env.WORKER_FUNCTION_NAME?.trim();
  if (!name) return null;
  return lambdaCaller(new LambdaClient(awsClientConfig(env)), name);
}

// @vitest-environment node
import type { LambdaClient } from "@aws-sdk/client-lambda";
import { describe, expect, it } from "vitest";
import { lambdaCaller, replyResult, unconfiguredWorker, workerFromEnv } from "../lib/worker";

// The synchronous Worker call. The Lambda client is a fake, so no AWS call is made.

const encode = (text: string) => new TextEncoder().encode(text);

function fakeLambda(reply: unknown): { client: LambdaClient; sent: unknown[] } {
  const sent: unknown[] = [];
  const client = {
    async send(command: unknown) {
      sent.push(command);
      if (reply instanceof Error) throw reply;
      return reply;
    },
  } as unknown as LambdaClient;
  return { client, sent };
}

describe("replyResult", () => {
  it("returns the value of a successful reply", () => {
    expect(replyResult(encode(JSON.stringify({ ok: true, value: { key: "k" } })))).toEqual({
      ok: true,
      value: { key: "k" },
    });
  });

  it("returns the coded error of a refused reply", () => {
    expect(
      replyResult(
        encode(JSON.stringify({ ok: false, error: { code: "E_CAP_EXCEEDED", message: "Limit." } })),
      ),
    ).toEqual({ ok: false, error: { code: "E_CAP_EXCEEDED", message: "Limit." } });
  });

  it("returns the caller's failure code for a coded error the Booth does not define", () => {
    const payload = encode(
      JSON.stringify({ ok: false, error: { code: "E_NEW_THING", message: "Unknown." } }),
    );
    expect(replyResult(payload, "E_FFMPEG")).toEqual({
      ok: false,
      error: { code: "E_FFMPEG", message: "Unknown." },
    });
  });

  it("treats an unreadable, empty or unknown reply as unavailable", () => {
    for (const payload of [
      undefined,
      encode("not json"),
      encode("null"),
      encode(JSON.stringify({ ok: false, error: { code: "boom" } })),
    ]) {
      expect(replyResult(payload)).toMatchObject({
        ok: false,
        error: { code: "E_VISION_UNAVAILABLE" },
      });
    }
  });
});

describe("lambdaCaller", () => {
  it("invokes the function synchronously and returns its value", async () => {
    const { client, sent } = fakeLambda({
      Payload: encode(JSON.stringify({ ok: true, value: { key: "k" } })),
    });
    const r = await lambdaCaller(client, "worker-fn").call({ kind: "mix", projectId: "p" });
    expect(r).toEqual({ ok: true, value: { key: "k" } });
    const command = sent[0] as { input: { FunctionName: string; InvocationType: string } };
    expect(command.input.FunctionName).toBe("worker-fn");
    expect(command.input.InvocationType).toBe("RequestResponse");
  });

  it("reports an invocation that the function failed as unavailable", async () => {
    const { client } = fakeLambda({ FunctionError: "Unhandled", Payload: encode("{}") });
    const r = await lambdaCaller(client, "worker-fn").call({ kind: "shorten" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_UNAVAILABLE" } });
  });

  it("reports a failed send as unavailable", async () => {
    const { client } = fakeLambda(new Error("network"));
    const r = await lambdaCaller(client, "worker-fn").call({ kind: "mix" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_UNAVAILABLE" } });
  });

  it("reports a failed mix under the code the caller names", async () => {
    const { client } = fakeLambda({ FunctionError: "Unhandled", Payload: encode("{}") });
    const r = await lambdaCaller(client, "worker-fn").call({ kind: "mix" }, "E_FFMPEG");
    expect(r).toMatchObject({ ok: false, error: { code: "E_FFMPEG" } });
  });
});

describe("worker configuration", () => {
  it("names no worker when WORKER_FUNCTION_NAME is unset", () => {
    expect(workerFromEnv({})).toBeNull();
    expect(workerFromEnv({ WORKER_FUNCTION_NAME: "  " })).toBeNull();
  });

  it("the unconfigured caller refuses without a call", async () => {
    const r = await unconfiguredWorker().call({ kind: "shorten" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_UNAVAILABLE" } });
  });
});

describe("lambdaCaller time limit (route maxDuration)", () => {
  it("stops a call that outlives the limit and answers with the caller's code", async () => {
    let aborted = false;
    const client = {
      send(_command: unknown, options?: { abortSignal?: AbortSignal }) {
        return new Promise((_resolve, reject) => {
          options?.abortSignal?.addEventListener("abort", () => {
            aborted = true;
            reject(new Error("aborted"));
          });
        });
      },
    } as unknown as LambdaClient;
    const r = await lambdaCaller(client, "worker", 20).call({ kind: "mix" }, "E_AUDIO_UNAVAILABLE");
    expect(aborted).toBe(true);
    expect(r).toEqual({
      ok: false,
      error: {
        code: "E_AUDIO_UNAVAILABLE",
        message: "The worker took too long to answer. Try again.",
      },
    });
  });

  it("keeps the limit below the 300 s route maximum", async () => {
    const { WORKER_CALL_TIMEOUT_MS } = await import("../lib/worker");
    expect(WORKER_CALL_TIMEOUT_MS).toBeLessThan(300_000);
  });
});

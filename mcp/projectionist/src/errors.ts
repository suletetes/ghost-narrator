import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ErrorCode } from "@ghost-narrator/core";

/** Version of the JSON result shape. Every successful result carries it (projectionist-mcp design 4). */
export const RESULT_SCHEMA_VERSION = 1;

/** A failed tool call. The body is `{ error: { code, message } }` and never throws (AC-MCP-11). */
export function failure(code: ErrorCode, message: string): CallToolResult {
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify({ error: { code, message } }) }],
  };
}

/** A successful tool call. The body is the value with `schemaVersion` added. */
export function success(value: Record<string, unknown>): CallToolResult {
  const body = { schemaVersion: RESULT_SCHEMA_VERSION, ...value };
  return { content: [{ type: "text", text: JSON.stringify(body) }] };
}

/**
 * Runs one tool call under a deadline (AC-MCP-12). The signal handed to the work aborts on the
 * deadline *or* when the client cancels the request, so the ffmpeg child (`execFile`'s `signal`)
 * and a paid Bedrock Converse request are stopped as well as no new work starting (BUG-036/037).
 * A `RangeError` from an argument builder maps to `E_VALIDATION`; any other thrown error returns
 * `E_FFMPEG` with a fixed message, so no stack trace, error text or path reaches the client
 * (AC-MCP-11, BUG-049).
 */
export async function guardCall(
  work: (signal: AbortSignal, scratchDir: string) => Promise<CallToolResult>,
  timeoutMs: number,
  cancellation?: AbortSignal | undefined,
): Promise<CallToolResult> {
  // A private scratch directory per call lets the sandbox hand ffmpeg an inode-pinned copy of each
  // validated input instead of a path string that can be swapped between check and use (BUG-038).
  // If it cannot be created, the call fails closed: never fall back to an unpinned path (audit #4).
  let scratchDir: string;
  try {
    scratchDir = await mkdtemp(join(tmpdir(), "gn-projectionist-"));
  } catch {
    return failure("E_INTERNAL", "A private working directory could not be created.");
  }
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<CallToolResult>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(failure("E_FFMPEG", "The tool call took longer than its time limit."));
    }, timeoutMs);
  });

  // The MCP SDK surfaces `notifications/cancelled` as an abort on the request signal. Join it
  // with our deadline controller so a client cancellation reaches the work without waiting for
  // the (possibly long) per-process timeout.
  let removeCancel: (() => void) | undefined;
  const cancelled = new Promise<CallToolResult>((resolve) => {
    if (cancellation === undefined) return;
    const onCancel = () => {
      controller.abort();
      resolve(failure("E_FFMPEG", "The tool call was cancelled."));
    };
    if (cancellation.aborted) {
      onCancel();
      return;
    }
    cancellation.addEventListener("abort", onCancel, { once: true });
    removeCancel = () => cancellation.removeEventListener("abort", onCancel);
  });

  const attempt = Promise.resolve()
    .then(() => work(controller.signal, scratchDir))
    .catch((error: unknown) =>
      error instanceof RangeError
        ? failure("E_VALIDATION", "The arguments are out of range.")
        : failure("E_FFMPEG", "The media step failed."),
    );
  const outcome = await Promise.race([
    attempt.then((result) => ({ result, fromWork: true })),
    deadline.then((result) => ({ result, fromWork: false })),
    cancelled.then((result) => ({ result, fromWork: false })),
  ]);
  // The timer has done its job (or is no longer needed once the work has returned). Stop it now so
  // it cannot keep the process alive after a cancellation.
  clearTimeout(timer);

  const cleanup = async (): Promise<void> => {
    // Keep the cancellation listener until the work has settled (audit #5). A late cancellation
    // still reaches an in-flight child, even though the client has already been answered.
    removeCancel?.();
    await rm(scratchDir, { recursive: true, force: true }).catch(() => {});
  };
  if (outcome.fromWork) {
    await cleanup();
  } else {
    // A deadline or cancellation only stops *new* work; an ffmpeg child or a paid request already in
    // flight was handed the aborted signal. Deleting the scratch directory here would pull the
    // filesystem out from under that attempt. Defer cleanup (and listener removal) until it settles,
    // while returning the timeout/cancel result to the client immediately (audit #5).
    void attempt.then(cleanup, cleanup);
  }
  return outcome.result;
}

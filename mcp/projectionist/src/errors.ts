import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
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
 * Runs one tool call under a deadline (AC-MCP-12). A call that runs past the deadline returns
 * `E_FFMPEG`, and the signal it passes to the work is aborted. The work checks that signal before
 * each ffmpeg run or OCR call, so nothing new starts after the deadline, and the title-card reader
 * forwards it to the Bedrock Converse request so a paid call already running is aborted (F25). Other
 * running processes are bounded by their own per-process timeout. A thrown error returns `E_FFMPEG`
 * with a fixed message, so no stack trace, error text or path reaches the client (AC-MCP-11).
 */
export async function guardCall(
  work: (signal: AbortSignal) => Promise<CallToolResult>,
  timeoutMs: number,
): Promise<CallToolResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<CallToolResult>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(failure("E_FFMPEG", "The tool call took longer than its time limit."));
    }, timeoutMs);
  });
  const attempt = Promise.resolve()
    .then(() => work(controller.signal))
    .catch(() => failure("E_FFMPEG", "The media step failed."));
  try {
    return await Promise.race([attempt, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

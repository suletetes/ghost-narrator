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

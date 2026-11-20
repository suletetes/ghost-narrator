import { realpath } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { realpathSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { runProcess, type ProcessRunner } from "@ghost-narrator/worker";
import type { ToolContext } from "./context";
import { TOOL_TIMEOUT_MS } from "./context";
import { failure, guardCall } from "./errors";
import { cardReaderFromEnv, type SignalAwareCardReader } from "./ocr";
import { TOOL_DESCRIPTIONS, TOOL_INPUT_SCHEMAS } from "./schemas";
import { TOOLS, type ToolSpec } from "./tools";

/** Names of the tools the Projectionist MCP server exposes. */
export const PROJECTIONIST_TOOLS = [
  "detect_shots",
  "detect_speech",
  "extract_frames",
  "read_title_cards",
] as const;

export type ProjectionistTool = (typeof PROJECTIONIST_TOOLS)[number];

export interface ServerOptions {
  /** Working directory. Defaults to WORKDIR, then to the process working directory. */
  workdir?: string;
  runner?: ProcessRunner;
  toolTimeoutMs?: number;
  /** Title-card reader. Defaults to the one the environment configures, if any. */
  cardReader?: SignalAwareCardReader | undefined;
  env?: NodeJS.ProcessEnv;
}

/** Resolves the working directory to its real path. Symbolic links are followed once here. */
export async function createContext(options: ServerOptions = {}): Promise<ToolContext> {
  const workdir = await realpath(resolve(options.workdir ?? process.cwd()));
  return {
    workdir,
    runner: options.runner ?? runProcess,
    toolTimeoutMs: options.toolTimeoutMs ?? TOOL_TIMEOUT_MS,
    cardReader:
      "cardReader" in options
        ? options.cardReader
        : cardReaderFromEnv(options.env ?? process.env, workdir),
  };
}

/** The MCP server: lists the four tools and dispatches each call after checking its arguments. */
export function createServer(context: ToolContext): Server {
  const server = new Server(
    { name: "projectionist", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: PROJECTIONIST_TOOLS.map((name): Tool => ({
      name,
      description: TOOL_DESCRIPTIONS[name] ?? "",
      inputSchema: TOOL_INPUT_SCHEMAS[name] as Tool["inputSchema"],
    })),
  }));

  server.setRequestHandler(
    CallToolRequestSchema,
    async (request, extra): Promise<CallToolResult> => {
      const name = request.params.name;
      // Own keys only: a name such as "constructor" must not reach Object.prototype.
      const spec: ToolSpec | undefined = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined;
      if (spec === undefined) return failure("E_NOT_FOUND", "There is no tool with that name.");
      const args = request.params.arguments ?? {};
      // The SDK handles `notifications/cancelled` and aborts `extra.signal` for the matching
      // request id. Feeding that signal into guardCall lets a client cancel a paid or ffmpeg-bound
      // call mid-flight instead of waiting for the deadline (BUG-037). We do not register our own
      // cancellation notification handler: doing so would replace the SDK's internal handler that
      // drives this per-request signal.
      return guardCall(
        (signal, scratchDir) => spec.execute(args, { ...context, signal, scratchDir }),
        context.toolTimeoutMs,
        extra.signal,
      );
    },
  );

  return server;
}

/** Starts the server on stdio. The working directory comes from WORKDIR (projectionist-mcp design 3). */
export async function main(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const context = await createContext({ workdir: env.WORKDIR ?? process.cwd(), env });
  await createServer(context).connect(new StdioServerTransport());
}

// Start over stdio only when this file is the entry point. Imports from tests do not start it.
const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
  main().catch(() => {
    process.stderr.write("projectionist: the server could not start.\n");
    process.exitCode = 1;
  });
}

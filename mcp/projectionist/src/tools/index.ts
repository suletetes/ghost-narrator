import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { z } from "zod";
import type { ToolContext } from "../context";
import { failure } from "../errors";
import {
  detectShotsInput,
  detectSpeechInput,
  extractFramesInput,
  readTitleCardsInput,
} from "../schemas";
import { runDetectShots } from "./detectShots";
import { runDetectSpeech } from "./detectSpeech";
import { runExtractFrames } from "./extractFrames";
import { runReadTitleCards } from "./readTitleCards";

/** One tool: checks its arguments against the zod schema, then runs. */
export interface ToolSpec {
  execute(args: unknown, context: ToolContext): Promise<CallToolResult>;
}

/**
 * Wraps a tool. Arguments that fail the schema return `E_VALIDATION` and nothing runs. The message
 * names the failing field, never the value that was sent (AC-MCP-10).
 */
export function defineTool<I>(
  schema: z.ZodType<I>,
  run: (input: I, context: ToolContext) => Promise<CallToolResult>,
): ToolSpec {
  return {
    async execute(args, context) {
      const parsed = schema.safeParse(args);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        const field = first?.path.join(".") ?? "";
        const where = field === "" ? "" : ` (${field})`;
        return failure("E_VALIDATION", `The arguments do not match the tool schema${where}.`);
      }
      return run(parsed.data, context);
    },
  };
}

/** Registered tools by name. A tool is added here when its implementation exists. */
export const TOOLS: Partial<Record<string, ToolSpec>> = {
  detect_shots: defineTool(detectShotsInput, runDetectShots),
  detect_speech: defineTool(detectSpeechInput, runDetectSpeech),
  extract_frames: defineTool(extractFramesInput, runExtractFrames),
  read_title_cards: defineTool(readTitleCardsInput, runReadTitleCards),
};

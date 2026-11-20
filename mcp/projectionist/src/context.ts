import type { ProcessRunner } from "@ghost-narrator/worker";
import type { SignalAwareCardReader } from "./ocr";

/** Timeout of one tool call (projectionist-mcp AC-MCP-12). */
export const TOOL_TIMEOUT_MS = 60_000;

/** Everything a tool needs. Tests build one with a fake runner. */
export interface ToolContext {
  /** Real, absolute path of the working directory. Every input path must stay inside it (AC-MCP-10). */
  workdir: string;
  /** Runs ffmpeg and ffprobe with argument arrays (REQ-SEC-009). */
  runner: ProcessRunner;
  /** Limit for one tool call, in milliseconds. */
  toolTimeoutMs: number;
  /** Reads title-card text. Undefined when OCR is not configured (AC-MCP-13). */
  cardReader?: SignalAwareCardReader | undefined;
  /** Aborted when the tool call's time limit passes. No new ffmpeg run or OCR call starts after that. */
  signal?: AbortSignal | undefined;
  /**
   * Private directory for inode-pinned copies of validated input files (BUG-038). Created and
   * removed per call by `guardCall`. When absent, tools use the validated path directly.
   */
  scratchDir?: string | undefined;
}

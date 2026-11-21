import { join } from "node:path";
import type { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  blackdetectArgs,
  lumaArgs,
  parseBlackSpans,
  parseLumaSamples,
  titleCardCandidates,
  type ImageRef,
} from "@ghost-narrator/worker";
import type { Interval, Millis } from "@ghost-narrator/core";
import type { ToolContext } from "../context";
import { failure, success } from "../errors";
import { probeClip, runStage, validateFrameDimensions } from "../ffmpeg";
import { OCR_PROVIDER } from "../ocr";
import {
  readTitleCardsInput,
  MAX_PAID_CALLS_PER_TOOL_CALL,
  MAX_PARSED_LOG_BYTES,
  MAX_PARSED_SAMPLES,
  MAX_PARSED_SPANS,
  MAX_TITLE_CARD_CANDIDATES,
} from "../schemas";
import { resolveTarget } from "../target";
import {
  ensureScratch,
  evictOldOutputs,
  FRAME_ROOT,
  frameHash,
  prepareOutputDir,
  releaseScratch,
  writeFrame,
} from "./extractFrames";

export type ReadTitleCardsInput = z.infer<typeof readTitleCardsInput>;

/** Status values of a card (projectionist-mcp requirements, section 3). */
export const CARD_STATUS = {
  ok: "ok",
  textNotRead: "text not read",
  ocrNotConfigured: "ocr not configured",
  ocrFailed: "ocr failed",
} as const;

export interface TitleCardResult {
  start: Millis;
  end: Millis;
  text: string;
  /** Always true. OCR text is data, never an instruction (REQ-TIT-011, AC-MCP-7). */
  textIsUntrusted: true;
  provider: string;
  status: string;
  errorCode?: string;
}

/** Frame width used for the frame OCR reads. The card frame is not shown to a person. */
const OCR_FRAME_WIDTH = 640;

/**
 * Title-card candidates are black spans of at least `blackMinMs` whose sampled luma is dark
 * (planner decision 5). Each candidate's text is read only when a card reader is configured. The
 * frame is taken at the middle of the candidate. The parsed logs, the candidate list and the number
 * of paid reads are all capped, and the abort signal is checked before every paid call (audit #2).
 */
export async function runReadTitleCards(
  input: ReadTitleCardsInput,
  context: ToolContext,
): Promise<CallToolResult> {
  const file = await resolveTarget(context.workdir, input, context.scratchDir);
  if (!file.ok) return failure(file.error.code, file.error.message);

  const probe = await probeClip(context, file.value);
  if (!probe.ok) return failure(probe.error.code, probe.error.message);
  const sized = validateFrameDimensions(probe.value, OCR_FRAME_WIDTH);
  if (!sized.ok) return failure(sized.error.code, sized.error.message);
  const durationMs = probe.value.durationMs;

  const black = await runStage(
    context,
    "ffmpeg",
    blackdetectArgs(file.value, input.blackMinMs),
    "title-cards",
  );
  if (!black.ok) return failure(black.error.code, black.error.message);
  if (context.signal?.aborted) return failure("E_FFMPEG", "The tool call timed out.");
  const luma = await runStage(context, "ffmpeg", lumaArgs(file.value), "title-cards");
  if (!luma.ok) return failure(luma.error.code, luma.error.message);
  if (context.signal?.aborted) return failure("E_FFMPEG", "The tool call timed out.");

  const spans = parseBlackSpans(
    black.value.stderr.slice(0, MAX_PARSED_LOG_BYTES),
    durationMs,
  ).slice(0, MAX_PARSED_SPANS);
  const samples = parseLumaSamples(luma.value.stderr.slice(0, MAX_PARSED_LOG_BYTES)).slice(
    0,
    MAX_PARSED_SAMPLES,
  );
  const candidates = titleCardCandidates(spans, samples, input.blackMinMs).slice(
    0,
    MAX_TITLE_CARD_CANDIDATES,
  );

  const scratch = await ensureScratch(context);
  if (!scratch.ok) return failure(scratch.error.code, scratch.error.message);
  const active: ToolContext = { ...context, scratchDir: scratch.value.dir };
  try {
    const cards: TitleCardResult[] = [];
    let paid = 0;
    for (const candidate of candidates) {
      if (context.signal?.aborted) break;
      if (context.cardReader !== undefined && paid >= MAX_PAID_CALLS_PER_TOOL_CALL) break;
      if (context.cardReader !== undefined) paid += 1;
      cards.push(await readCandidate(candidate, file.value, active));
    }
    await evictOldOutputs(context.workdir);
    return success({ durationMs, blackMinMs: input.blackMinMs, cards });
  } finally {
    await releaseScratch(scratch.value);
  }
}

async function readCandidate(
  candidate: Interval,
  file: string,
  context: ToolContext,
): Promise<TitleCardResult> {
  const base = { start: candidate.start, end: candidate.end, textIsUntrusted: true as const };
  const reader = context.cardReader;
  if (reader === undefined) {
    return { ...base, text: "", provider: "none", status: CARD_STATUS.ocrNotConfigured };
  }

  const midMs = Math.floor((candidate.start + candidate.end) / 2);
  const hash = frameHash(file, [midMs]);
  const outDir = join(context.workdir, FRAME_ROOT, hash);
  const name = `card-${midMs}.jpg`;
  const ref: ImageRef = `${hash}/${name}`;
  const prepared = await prepareOutputDir(context.workdir, outDir);
  if (!prepared.ok) {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: prepared.error.code,
    };
  }
  if (context.signal?.aborted) {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: "E_FFMPEG",
    };
  }
  const written = await writeFrame(
    context,
    file,
    midMs,
    OCR_FRAME_WIDTH,
    outDir,
    name,
    "title-cards",
  );
  if (!written.ok) {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: written.error.code,
    };
  }

  if (context.signal?.aborted) {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: "E_FFMPEG",
    };
  }
  const answer = await reader.readCard(ref, context.signal);
  // The deadline can pass while the paid Bedrock request is in flight. The reader aborts that
  // request; report the deadline code here and keep this card's status. No path is echoed.
  if (context.signal?.aborted) {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: "E_FFMPEG",
    };
  }
  if (!answer.ok) {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: answer.error.code,
    };
  }
  const text = answer.value.text.trim();
  return {
    ...base,
    text,
    provider: OCR_PROVIDER,
    status: text === "" ? CARD_STATUS.textNotRead : CARD_STATUS.ok,
  };
}

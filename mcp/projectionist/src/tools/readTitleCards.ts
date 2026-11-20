import { mkdir } from "node:fs/promises";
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
import { probeClip, runStage } from "../ffmpeg";
import { OCR_PROVIDER } from "../ocr";
import { readTitleCardsInput } from "../schemas";
import { resolveTarget } from "../target";
import { FRAME_ROOT, frameHash, frameJpegArgs } from "./extractFrames";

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
 * frame is taken at the middle of the candidate.
 */
export async function runReadTitleCards(
  input: ReadTitleCardsInput,
  context: ToolContext,
): Promise<CallToolResult> {
  const file = await resolveTarget(context.workdir, input, context.scratchDir);
  if (!file.ok) return failure(file.error.code, file.error.message);

  const probe = await probeClip(context, file.value);
  if (!probe.ok) return failure(probe.error.code, probe.error.message);
  const durationMs = probe.value.durationMs;

  const black = await runStage(
    context,
    "ffmpeg",
    blackdetectArgs(file.value, input.blackMinMs),
    "title-cards",
  );
  if (!black.ok) return failure(black.error.code, black.error.message);
  const luma = await runStage(context, "ffmpeg", lumaArgs(file.value), "title-cards");
  if (!luma.ok) return failure(luma.error.code, luma.error.message);

  const spans: Interval[] = parseBlackSpans(black.value.stderr, durationMs);
  const candidates = titleCardCandidates(
    spans,
    parseLumaSamples(luma.value.stderr),
    input.blackMinMs,
  );

  const cards: TitleCardResult[] = [];
  for (const candidate of candidates) {
    if (context.signal?.aborted) break;
    cards.push(await readCandidate(candidate, file.value, context));
  }
  return success({ durationMs, blackMinMs: input.blackMinMs, cards });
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
  try {
    await mkdir(outDir, { recursive: true });
  } catch {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: "E_VALIDATION",
    };
  }
  const framed = await runStage(
    context,
    "ffmpeg",
    frameJpegArgs(file, midMs, join(outDir, name), OCR_FRAME_WIDTH),
    "title-cards",
  );
  if (!framed.ok) {
    return {
      ...base,
      text: "",
      provider: OCR_PROVIDER,
      status: CARD_STATUS.ocrFailed,
      errorCode: framed.error.code,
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

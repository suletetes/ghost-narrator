import {
  ConverseCommand,
  type BedrockRuntimeClient,
  type ConverseCommandInput,
  type ContentBlock,
} from "@aws-sdk/client-bedrock-runtime";
import { err, ok, type Result } from "../../../core/src/result";
import { criticOutputSchema, type CriticOutput } from "./critic";
import {
  buildCriticPrompt,
  buildDraftPrompt,
  buildOcrPrompt,
  CRITIC_SYSTEM,
  DRAFT_SYSTEM,
  OCR_SYSTEM,
} from "./prompt";
import { draftedCueSchema, ocrOutputSchema, type DraftedCue, type OcrOutput } from "./schemas";
import { isImageRef, type DraftInput, type ImageRef, type VisionDrafter } from "./port";

/** Timeout of one Bedrock vision call. A timeout is not retried (umbrella 10.1, N-07). */
export const VISION_TIMEOUT_MS = 60_000;

/** Attempts for a call whose output fails the schema: one call and one retry (REQ-DRF-006). */
const SCHEMA_ATTEMPTS = 2;

/** Output cap for a draft or OCR call. Drafts are at most 500 characters, so this is generous. */
export const MAX_OUTPUT_TOKENS = 400;

/**
 * A critic answer holds up to eight findings, each with a note, and an optional shortened cue. The
 * shared 400-token cap cut long critiques off mid-JSON, so the strict schema rejected them (audit
 * finding 7). Critique calls get their own, larger cap.
 */
export const CRITIC_MAX_OUTPUT_TOKENS = 1200;

/**
 * The part of the Bedrock Runtime client the drafter uses. It returns the text of the first text
 * block of the answer, or null. Tests implement this interface; no network call happens in tests.
 */
export interface ConverseClient {
  converse(input: ConverseCommandInput, options: { signal: AbortSignal }): Promise<string | null>;
}

/** Adapts the AWS SDK client to `ConverseClient`. The SDK is only reached through this function. */
export function converseClientFrom(client: BedrockRuntimeClient): ConverseClient {
  return {
    async converse(input, options) {
      const response = await client.send(new ConverseCommand(input), {
        abortSignal: options.signal,
      });
      // Converse returns token usage. Emitting it as a structured log makes a real run's
      // Bedrock cost computable from CloudWatch Logs without needing billing access.
      // No key, account id or prompt text is logged.
      const usage = response.usage;
      if (usage) {
        console.info(
          `BEDROCK_USAGE model=${input.modelId} input=${usage.inputTokens ?? 0} output=${usage.outputTokens ?? 0} total=${usage.totalTokens ?? 0}`,
        );
      }
      const block = response.output?.message?.content?.find(
        (b: ContentBlock) => "text" in b && typeof b.text === "string",
      );
      return block && "text" in block && typeof block.text === "string" ? block.text : null;
    },
  };
}

export interface BedrockDrafterOptions {
  /** Model id. It comes from BEDROCK_MODEL_ID only (REQ-DRF-003). */
  modelId: string;
  client: ConverseClient;
  /** Reads the bytes of a keyframe or card frame by its S3 key. */
  loadImage: (ref: ImageRef) => Promise<Uint8Array>;
  timeoutMs?: number;
}

/** Reads the model id from the environment variable BEDROCK_MODEL_ID. */
export function modelIdFromEnv(env: Record<string, string | undefined>): Result<string> {
  const value = env.BEDROCK_MODEL_ID?.trim();
  if (!value) return err("E_VISION_UNAVAILABLE", "The vision model is not configured.");
  return ok(value);
}

/**
 * Removes one surrounding markdown code fence, if present. Nova Lite sometimes wraps valid JSON
 * in ```json even when the prompt forbids it. This only unwraps the fence. The JSON inside is
 * still parsed exactly and checked by the strict schema, so malformed or extra-key output is
 * still rejected (steering: security, item 1).
 */
export function unwrapJsonFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1]!.trim() : trimmed;
}

/**
 * Parses model output as JSON after removing an optional fence, then checks the strict schema.
 * Output that does not parse or does not match is rejected, not repaired.
 */
export function parseModelJson<T>(
  text: string,
  schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } },
): T | null {
  let raw: unknown;
  try {
    raw = JSON.parse(unwrapJsonFence(text));
  } catch {
    return null;
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Vision drafter that calls Bedrock through the Converse API. */
export class BedrockDrafter implements VisionDrafter {
  private readonly timeoutMs: number;

  constructor(private readonly options: BedrockDrafterOptions) {
    this.timeoutMs = options.timeoutMs ?? VISION_TIMEOUT_MS;
  }

  async draft(input: DraftInput): Promise<Result<DraftedCue>> {
    const images = await this.loadImages(input.keyframes);
    if (!images.ok) return images;
    const content: ContentBlock[] = [
      { text: buildDraftPrompt(input) },
      ...images.value.map((bytes) => imageBlock(bytes)),
    ];
    return this.askForJson(DRAFT_SYSTEM, content, draftedCueSchema);
  }

  async readCard(frame: ImageRef): Promise<Result<{ text: string }>> {
    const images = await this.loadImages([frame]);
    if (!images.ok) return images;
    const content: ContentBlock[] = [
      { text: buildOcrPrompt() },
      ...images.value.map((bytes) => imageBlock(bytes)),
    ];
    const result = await this.askForJson<OcrOutput>(OCR_SYSTEM, content, ocrOutputSchema);
    if (!result.ok) return result;
    return ok({ text: result.value.text.trim() });
  }

  /** Critic pass over one cue. Text only, no images, so the model has nothing else to read. */
  async critique(input: { text: string; neighbors: string[] }): Promise<Result<CriticOutput>> {
    return this.askForJson<CriticOutput>(
      CRITIC_SYSTEM,
      [{ text: buildCriticPrompt(input) }],
      criticOutputSchema,
      CRITIC_MAX_OUTPUT_TOKENS,
    );
  }

  private async loadImages(refs: ImageRef[]): Promise<Result<Uint8Array[]>> {
    if (refs.length === 0 || !refs.every(isImageRef)) {
      return err("E_VISION_INVALID", "The image reference is not valid.");
    }
    try {
      return ok(await Promise.all(refs.map((ref) => this.options.loadImage(ref))));
    } catch {
      return err("E_VISION_UNAVAILABLE", "The frame could not be read.");
    }
  }

  /**
   * Calls the model and validates the answer. A schema failure gets one more call. A timeout or a
   * service error returns `E_VISION_UNAVAILABLE` at once, with no retry.
   */
  private async askForJson<T>(
    system: string,
    content: ContentBlock[],
    schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } },
    maxTokens: number = MAX_OUTPUT_TOKENS,
  ): Promise<Result<T>> {
    for (let attempt = 1; attempt <= SCHEMA_ATTEMPTS; attempt++) {
      const answer = await this.converse(system, content, maxTokens);
      if (!answer.ok) return answer;
      const parsed = parseModelJson(answer.value, schema);
      if (parsed !== null) return ok(parsed);
    }
    return err("E_VISION_INVALID", "The model output did not match the schema.");
  }

  private async converse(
    system: string,
    content: ContentBlock[],
    maxTokens: number = MAX_OUTPUT_TOKENS,
  ): Promise<Result<string>> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("timeout"));
      }, this.timeoutMs);
    });
    try {
      const text = await Promise.race([
        this.options.client.converse(
          {
            modelId: this.options.modelId,
            // Rules live in the system field. The user message holds only data and images.
            system: [{ text: system }],
            messages: [{ role: "user", content }],
            inferenceConfig: { maxTokens, temperature: 0 },
          },
          { signal: controller.signal },
        ),
        timeout,
      ]);
      // A missing text block is an empty answer, which fails the schema on the next check.
      return ok(text ?? "");
    } catch {
      return err("E_VISION_UNAVAILABLE", "The vision model did not answer.");
    } finally {
      clearTimeout(timer);
    }
  }
}

function imageBlock(bytes: Uint8Array): ContentBlock {
  return { image: { format: "jpeg", source: { bytes } } };
}

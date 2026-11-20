import { err, ok, type Result } from "../../core/src/result";
import { flagCard, readingTimeMs } from "../../core/src/titlecards";
import { imageHash, type DescriptionCache } from "./cache";
import type { CardRecord } from "./artifacts";
import type { ImageRef } from "./drafter/port";
import type { ObjectStore } from "./store";

/** Words per minute used for the reading time of a card (Assumption A-33). */
export const READING_WORDS_PER_MINUTE = 160;

/** Bounds on a card retry request (N-08). */
export const MAX_RETRY_CARD_IDS = 500;
export const MAX_CARD_ID_LENGTH = 64;

/** The part of the vision drafter the title-card OCR uses. */
export interface CardReader {
  readCard(frame: ImageRef): Promise<Result<{ text: string }>>;
}

/** Version of the OCR prompt, recorded in the cache scope (BUG-035). */
export const OCR_PROMPT_VERSION = "ocr-v1";

/**
 * Cache scope of title-card reads. It differs from the shot draft scope, so the two never share an
 * entry, and carries the prompt version so an OCR prompt change cannot reuse stale text.
 */
export function ocrCacheScope(modelId: string): string {
  return `ocr|${OCR_PROMPT_VERSION}|${modelId}`;
}

export interface TitleOcrDeps {
  projectId: string;
  reader: CardReader;
  cache: DescriptionCache;
  store: ObjectStore;
  /** Model id from BEDROCK_MODEL_ID. It is part of the cache key. */
  modelId: string;
}

/**
 * Checks a card retry request: 1 to 500 ids, each 1 to 64 characters, with no duplicates (N-08).
 */
export function validateRetryIds(cardIds: readonly string[]): Result<string[]> {
  if (cardIds.length === 0 || cardIds.length > MAX_RETRY_CARD_IDS) {
    return err("E_VALIDATION", `A retry takes from 1 to ${MAX_RETRY_CARD_IDS} ids.`);
  }
  const seen = new Set<string>();
  for (const id of cardIds) {
    if (id.length === 0 || id.length > MAX_CARD_ID_LENGTH) {
      return err("E_VALIDATION", `Each id is 1 to ${MAX_CARD_ID_LENGTH} characters.`);
    }
    if (seen.has(id)) return err("E_VALIDATION", "Ids must be unique.");
    seen.add(id);
  }
  return ok([...seen]);
}

/**
 * Reads one card's text (REQ-TIT-002). Empty text is valid and marks the card "text not read"
 * (REQ-TIT-009). A failed read records its error code on the card, keeps the block as unavailable
 * time, and leaves the card retryable (REQ-TIT-012, N-08). The block times never change.
 */
export async function readCardText(deps: TitleOcrDeps, card: CardRecord): Promise<CardRecord> {
  const block = card.readAloud;
  const unread = (errorCode: CardRecord["errorCode"]): CardRecord => ({
    ...card,
    readAloud: { ...block, text: "", flagged: false, textNotRead: true },
    ...(errorCode === undefined ? {} : { errorCode }),
  });
  if (card.frameKey === undefined) return unread(card.errorCode);

  const frame = card.frameKey;
  const bytes = await deps.store.getBytes(frame);
  if (bytes === null) return unread("E_VISION_UNAVAILABLE");

  const hash = imageHash(bytes);
  const scope = ocrCacheScope(deps.modelId);
  let text = (await deps.cache.get(deps.projectId, hash, scope))?.text ?? null;
  if (text === null) {
    const answer = await deps.reader.readCard(frame);
    if (!answer.ok) return unread(answer.error.code);
    text = answer.value.text.trim();
    await deps.cache.put(deps.projectId, hash, scope, { text });
  }

  const reading = readingTimeMs(text, READING_WORDS_PER_MINUTE);
  const readAloud = flagCard(
    { ...block, text, textNotRead: text.length === 0, flagged: false },
    reading,
  );
  return { readAloud, frameKey: frame };
}

/**
 * Reads every card in order. A card that fails does not stop the others (REQ-TIT-012). A card
 * that succeeds drops its earlier error code, because the new record has none.
 */
export async function readAllCards(
  deps: TitleOcrDeps,
  cards: readonly CardRecord[],
): Promise<CardRecord[]> {
  const out: CardRecord[] = [];
  for (const card of cards) out.push(await readCardText(deps, card));
  return out;
}

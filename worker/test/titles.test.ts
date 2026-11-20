import { describe, expect, it } from "vitest";
import { err, ok } from "../../core/src/result";
import { objectDescriptionCache } from "../src/cache";
import { FakeDrafter } from "../src/drafter/fake";
import type { CardRecord } from "../src/artifacts";
import {
  OCR_PROMPT_VERSION,
  ocrCacheScope,
  readAllCards,
  readCardText,
  validateRetryIds,
  type TitleOcrDeps,
} from "../src/titles";
import { memoryStore } from "./support/memory";

// REQ-TIT-002, REQ-TIT-008, REQ-TIT-009, REQ-TIT-012, REQ-DRF-004, REQ-DRF-011, N-08, A-33.

const FRAME = "frames/p1/card-1.jpg";
const THIRTY_FIVE_WORDS = Array.from({ length: 35 }, (_, i) => `word${i}`).join(" ");

/** An explicit undefined frameKey removes the property, which means no frame was stored. */
function card(
  overrides: Partial<Omit<CardRecord, "frameKey">> & { frameKey?: string | undefined } = {},
): CardRecord {
  return {
    readAloud: { id: "card-1", text: "", start: 0, end: 6000, flagged: false, textNotRead: true },
    frameKey: FRAME,
    ...overrides,
  } as CardRecord;
}

function deps(
  reader: FakeDrafter,
  frames: Record<string, Uint8Array> = { [FRAME]: new Uint8Array([7]) },
) {
  const store = memoryStore(frames);
  const cache = objectDescriptionCache(store.store);
  const d: TitleOcrDeps = {
    projectId: "p1",
    reader,
    cache,
    store: store.store,
    modelId: "model-a",
  };
  return { d, store, cache };
}

describe("ocrCacheScope (REQ-DRF-004, BUG-035)", () => {
  it("includes the prompt version so a prompt change cannot reuse stale text", () => {
    const scope = ocrCacheScope("model-a");
    expect(scope).toContain(OCR_PROMPT_VERSION);
    expect(scope).not.toBe(ocrCacheScope("model-b"));
  });
});

describe("readCardText (REQ-TIT-002, REQ-TIT-008, REQ-TIT-009)", () => {
  it("sets the text and flags the block when its reading time exceeds the on-screen time", async () => {
    const reader = new FakeDrafter({ readCard: () => ok({ text: THIRTY_FIVE_WORDS }) });
    const { d } = deps(reader);
    // 35 words at 160 words per minute is about 13 s. The block is 6 s on screen.
    const out = await readCardText(d, card());
    expect(out.readAloud).toMatchObject({
      text: THIRTY_FIVE_WORDS,
      flagged: true,
      textNotRead: false,
    });
    expect(out.errorCode).toBeUndefined();
    expect(out.readAloud.start).toBe(0);
    expect(out.readAloud.end).toBe(6000);
  });

  it("treats empty text as a valid read that marks the card text not read (REQ-TIT-006)", async () => {
    const reader = new FakeDrafter({ readCard: () => ok({ text: "" }) });
    const { d } = deps(reader);
    const out = await readCardText(d, card());
    expect(out.readAloud).toMatchObject({ text: "", textNotRead: true, flagged: false });
    expect(out.errorCode).toBeUndefined();
  });

  it("records the error code on a failed card, keeps the block, and marks it text not read (REQ-TIT-012)", async () => {
    const reader = new FakeDrafter({ readCard: () => err("E_VISION_UNAVAILABLE", "down") });
    const { d } = deps(reader);
    const out = await readCardText(d, card());
    expect(out).toMatchObject({
      errorCode: "E_VISION_UNAVAILABLE",
      readAloud: { id: "card-1", start: 0, end: 6000, textNotRead: true, text: "" },
    });
  });

  it("keeps the frame error code and does not call the model when no frame was stored", async () => {
    const reader = new FakeDrafter();
    const { d } = deps(reader);
    const out = await readCardText(d, card({ frameKey: undefined, errorCode: "E_FFMPEG" }));
    expect(out).toMatchObject({ errorCode: "E_FFMPEG", readAloud: { textNotRead: true } });
    expect(reader.readCalls).toHaveLength(0);
  });

  it("records E_VISION_UNAVAILABLE when the frame bytes are missing from the store", async () => {
    const reader = new FakeDrafter();
    const { d } = deps(reader, {});
    const out = await readCardText(d, card());
    expect(out.errorCode).toBe("E_VISION_UNAVAILABLE");
    expect(reader.readCalls).toHaveLength(0);
  });

  it("returns the stored description on a second call for the same frame and model (REQ-DRF-011)", async () => {
    const reader = new FakeDrafter({ readCard: () => ok({ text: "THE END" }) });
    const { d } = deps(reader);
    const first = await readCardText(d, card());
    const second = await readCardText(d, card());
    expect(second.readAloud.text).toBe("THE END");
    expect(second.readAloud.text).toBe(first.readAloud.text);
    expect(reader.readCalls).toHaveLength(1);
  });

  it("does not reuse a description across model ids (REQ-DRF-004)", async () => {
    const reader = new FakeDrafter({ readCard: () => ok({ text: "THE END" }) });
    const { d } = deps(reader);
    await readCardText(d, card());
    await readCardText({ ...d, modelId: "model-b" }, card());
    expect(reader.readCalls).toHaveLength(2);
  });

  it("does not cache a failed read, so a retry calls the model again", async () => {
    let calls = 0;
    const reader = new FakeDrafter({
      readCard: () => {
        calls += 1;
        return calls === 1 ? err("E_VISION_UNAVAILABLE", "down") : ok({ text: "RETRY" });
      },
    });
    const { d } = deps(reader);
    const failed = await readCardText(d, card());
    const retried = await readCardText(d, card());
    expect(failed.errorCode).toBe("E_VISION_UNAVAILABLE");
    expect(retried.errorCode).toBeUndefined();
    expect(retried.readAloud.text).toBe("RETRY");
    expect(reader.readCalls).toHaveLength(2);
  });
});

describe("readAllCards and the card retry bounds (N-08, REQ-TIT-012)", () => {
  it("keeps going after one card fails", async () => {
    const reader = new FakeDrafter({
      readCard: (frame) =>
        frame === "frames/p1/card-1.jpg" ? err("E_VISION_UNAVAILABLE", "x") : ok({ text: "OK" }),
    });
    const { d } = deps(reader, {
      "frames/p1/card-1.jpg": new Uint8Array([1]),
      "frames/p1/card-2.jpg": new Uint8Array([2]),
    });
    const out = await readAllCards(d, [
      card(),
      card({
        readAloud: {
          id: "card-2",
          text: "",
          start: 9000,
          end: 12000,
          flagged: false,
          textNotRead: true,
        },
        frameKey: "frames/p1/card-2.jpg",
      }),
    ]);
    expect(out[0]?.errorCode).toBe("E_VISION_UNAVAILABLE");
    expect(out[1]?.readAloud.text).toBe("OK");
  });

  it("accepts up to 500 unique card ids of at most 64 characters", () => {
    const many = Array.from({ length: 500 }, (_, i) => `card-${i}`);
    expect(validateRetryIds(many)).toEqual(ok(many));
    expect(validateRetryIds(["a".repeat(64)])).toEqual(ok(["a".repeat(64)]));
  });

  it("names ids, not cards, in the refusal, because shot and card retries share this check", () => {
    expect(validateRetryIds([])).toEqual(err("E_VALIDATION", "A retry takes from 1 to 500 ids."));
    expect(validateRetryIds(["x", "x"])).toEqual(err("E_VALIDATION", "Ids must be unique."));
  });

  it("refuses an empty list, more than 500 ids, an id over 64 characters, an empty id and duplicates", () => {
    expect(validateRetryIds([])).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(validateRetryIds(Array.from({ length: 501 }, (_, i) => `c${i}`))).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
    expect(validateRetryIds(["a".repeat(65)])).toMatchObject({ ok: false });
    expect(validateRetryIds([""])).toMatchObject({ ok: false });
    expect(validateRetryIds(["x", "x"])).toMatchObject({ ok: false });
  });
});

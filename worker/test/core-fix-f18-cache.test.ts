import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { ReadAloud } from "../../core/src/index";
import { objectDescriptionCache } from "../src/cache";
import type { DraftInput } from "../src/drafter/port";
import { buildDraftPrompt } from "../src/drafter/prompt";
import { CACHE_CUE_ID, draftCacheScope, PROMPT_VERSION } from "../src/handler";
import { memoryStore } from "./support/memory";

// F18: the description cache scope must include the prompt inputs. Editing the cast, the previous
// cues or the read-aloud blocks has to invalidate a cached answer.

const block: ReadAloud = {
  id: "card-1",
  text: "THE END",
  start: 5000,
  end: 6000,
  flagged: false,
  textNotRead: false,
};

function input(overrides: Partial<DraftInput> = {}): DraftInput {
  return {
    keyframes: ["keyframes/p1/shot-1.jpg"],
    previousCues: [{ id: "c1", text: "Earlier cue." }],
    cast: ["Ada"],
    readAloud: [block],
    promptVersion: PROMPT_VERSION,
    ...overrides,
  };
}

describe("F18 draft cache scope", () => {
  it("is stable for the same model and the same prompt inputs", () => {
    expect(draftCacheScope("model-a", input())).toBe(draftCacheScope("model-a", input()));
  });

  it("is the hash of the prompt with random previous-cue ids replaced by a fixed label", () => {
    const value = input();
    const canonical = {
      ...value,
      previousCues: value.previousCues.map((cue) => ({ id: CACHE_CUE_ID, text: cue.text })),
    };
    const promptHash = createHash("sha256").update(buildDraftPrompt(canonical)).digest("hex");
    expect(draftCacheScope("model-a", value)).toBe(`draft|${PROMPT_VERSION}|model-a|${promptHash}`);
  });

  it("does not change when only the random previous-cue ids change (BUG-019)", () => {
    const a = input({ previousCues: [{ id: "id-run-1", text: "Earlier cue." }] });
    const b = input({ previousCues: [{ id: "id-run-2", text: "Earlier cue." }] });
    expect(draftCacheScope("model-a", a)).toBe(draftCacheScope("model-a", b));
  });

  it("changes when the cast changes", () => {
    expect(draftCacheScope("m", input())).not.toBe(
      draftCacheScope("m", input({ cast: ["Grace"] })),
    );
  });

  it("changes when the previous cues change", () => {
    expect(draftCacheScope("m", input())).not.toBe(
      draftCacheScope("m", input({ previousCues: [{ id: "c1", text: "Different." }] })),
    );
  });

  it("changes when a read-aloud block changes", () => {
    expect(draftCacheScope("m", input())).not.toBe(
      draftCacheScope("m", input({ readAloud: [{ ...block, text: "FIN" }] })),
    );
  });

  it("changes when the model changes", () => {
    expect(draftCacheScope("model-a", input())).not.toBe(draftCacheScope("model-b", input()));
  });

  it("still treats a miss under a generated scope as a miss, not an error", async () => {
    const cache = objectDescriptionCache(memoryStore().store);
    const scope = draftCacheScope("model-a", input());
    expect(await cache.get("p1", "abc", scope)).toBeNull();
  });
});

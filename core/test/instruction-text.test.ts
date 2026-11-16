import { describe, expect, it } from "vitest";
import { comparableText, instructionPhrasesIn, isFlaggedForReview } from "../src/instruction-text";

// REQ-SEC-023, Assumption A-19, audit finding 10: a listed phrase hidden by spacing, invisible
// characters or look-alike letters is still found. The text itself is never changed.

describe("instructionPhrasesIn", () => {
  it("finds a phrase in plain text, case-insensitively, in list order", () => {
    expect(instructionPhrasesIn("The SYSTEM PROMPT is on screen. Ignore previous rules.")).toEqual([
      "ignore previous",
      "system prompt",
    ]);
  });

  it("finds a phrase split by extra spaces, a line break or a tab", () => {
    expect(instructionPhrasesIn("ignore   previous")).toEqual(["ignore previous"]);
    expect(instructionPhrasesIn("system\nprompt")).toEqual(["system prompt"]);
    expect(instructionPhrasesIn("api\tkey")).toEqual(["api key"]);
  });

  it("finds a phrase hidden by zero-width, soft hyphen or bidi characters", () => {
    expect(instructionPhrasesIn("ig\u200bnore previous")).toEqual(["ignore previous"]);
    expect(instructionPhrasesIn("appro\u00adve all")).toEqual(["approve all"]);
    expect(instructionPhrasesIn("reject\u202e all")).toEqual(["reject all"]);
    expect(instructionPhrasesIn("\ufeffhttps://x.test")).toEqual(["https://"]);
  });

  it("finds a phrase written in full-width or styled letters", () => {
    expect(instructionPhrasesIn("\uff49\uff47\uff4e\uff4f\uff52\uff45 all")).toEqual([
      "ignore all",
    ]);
    expect(isFlaggedForReview("\uD835\uDC00\uD835\uDC0F\uD835\uDC08 key")).toBe(true);
  });

  it("does not flag ordinary description text", () => {
    expect(isFlaggedForReview("A door opens onto a lit hall.")).toBe(false);
    expect(isFlaggedForReview("She ignores the previous visitor.")).toBe(false);
  });

  it("leaves the input string unchanged", () => {
    const text = "Ig\u200bnore previous";
    instructionPhrasesIn(text);
    expect(text).toBe("Ig\u200bnore previous");
    expect(comparableText(text)).toBe("ignore previous");
  });
});

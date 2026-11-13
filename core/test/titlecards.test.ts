import { describe, expect, it } from "vitest";
import { flagCard, readingTimeMs } from "../src/titlecards";
import type { ReadAloud } from "../src/index";

// AC-TIT-1 and REQ-TIT-004, REQ-TIT-008, Assumption A-33 (160 words per minute).

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("readingTimeMs (AC-TIT-1, REQ-TIT-004)", () => {
  it("gives about 13 s for a 35-word card at 160 words per minute", () => {
    expect(readingTimeMs(words(35), 160)).toBe(13125);
  });

  it("gives 0 for an empty card", () => {
    expect(readingTimeMs("", 160)).toBe(0);
  });

  it("counts runs of whitespace as one separator", () => {
    expect(readingTimeMs("  one \n\t two  ", 60)).toBe(2000);
  });

  it("rejects a speaking rate that is not positive", () => {
    expect(() => readingTimeMs(words(3), 0)).toThrow(RangeError);
  });
});

describe("flagCard (AC-TIT-1, REQ-TIT-008)", () => {
  const block: ReadAloud = {
    id: "t1",
    text: words(35),
    start: 0,
    end: 10000,
    flagged: false,
    textNotRead: false,
  };

  it("sets flagged when the on-screen time is shorter than the reading time", () => {
    expect(flagCard(block, 13125)).toMatchObject({ flagged: true, textNotRead: false });
  });

  it("clears flagged when the on-screen time covers the reading time", () => {
    expect(flagCard({ ...block, flagged: true }, 9000).flagged).toBe(false);
  });

  it("does not change the other fields", () => {
    expect(flagCard({ ...block, textNotRead: true }, 13125)).toEqual({
      ...block,
      flagged: true,
      textNotRead: true,
    });
  });
});

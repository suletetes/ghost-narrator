import { describe, expect, it } from "vitest";
import { describePlacement } from "../demo/PrototypeStudio";
import { REASON_TEXT } from "./export-logic";

// REQ-SCH-018: every reason a cue is unplaced has plain text. A raw code must never reach the page.

const REASONS = [
  "no-gap",
  "outside-tolerance",
  "order-conflict",
  "pause-budget",
  "pause-max",
] as const;

describe("unplaced reason text (REQ-SCH-018)", () => {
  it("has a sentence for every core reason, including pause-max", () => {
    for (const reason of REASONS) {
      expect(REASON_TEXT[reason], reason).toMatch(/[a-z ]{10,}\.$/);
      expect(REASON_TEXT[reason], reason).not.toBe(reason);
    }
  });

  it("the demo studio shows the pause-max sentence, not the raw code (B-06 d)", () => {
    expect(describePlacement({ kind: "unplaced", reason: "pause-max" })).toBe(
      "Unplaced: The description is longer than the longest pause allowed for one cue.",
    );
  });
});

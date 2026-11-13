import { describe, expect, it } from "vitest";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";
import { measureHash } from "../src/measure-hash";

// REQ-REV-014. The browser hash must equal the server hash, or a review decision is refused as stale.

const CASES: Array<[string, string, number]> = [
  ["The door opens.", "Joanna", 1],
  ["  The   door  opens slowly. ", "Matthew", 1.25],
  ["Caf\u00e9 opens at dawn.", "Joanna", 0.5],
  ["", "Joanna", 2],
];

describe("measureHash in the browser", () => {
  it.each(CASES)("equals the Worker hash for %j", (text, voiceId, rate) => {
    expect(measureHash(text, voiceId, rate)).toBe(hashMeasurement(text, voiceId, rate));
  });

  it("returns 64 lowercase hex characters", () => {
    expect(measureHash("A door opens.", "Joanna", 1)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("changes when the voice or the rate changes", () => {
    const base = measureHash("A door opens.", "Joanna", 1);
    expect(measureHash("A door opens.", "Matthew", 1)).not.toBe(base);
    expect(measureHash("A door opens.", "Joanna", 1.5)).not.toBe(base);
  });
});

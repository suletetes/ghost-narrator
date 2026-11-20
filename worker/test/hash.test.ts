import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashMeasurement } from "../src/measure/hash";

// REQ-REV-014: the hash changes when the text, voice or rate change.

describe("hashMeasurement (REQ-REV-014)", () => {
  it("is SHA-256 hex over the v1 field string with the Polly rate percent", () => {
    const expected = createHash("sha256").update("v1|Joanna|100|A door opens.").digest("hex");
    expect(hashMeasurement("A door opens.", "Joanna", 1)).toBe(expected);
  });

  it("is 64 lowercase hex characters", () => {
    expect(hashMeasurement("A door opens.", "Joanna", 1)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("hashes the integer rate percent that Polly renders, so no collision is possible", () => {
    // Both render SSML at 101%, and both hash to that same canonical percent.
    expect(hashMeasurement("a", "v", 1.0051)).toBe(hashMeasurement("a", "v", 1.0149));
    // 1.0049 renders 100%, so it must not collide with a cue rendered at 101% (BUG-017).
    expect(hashMeasurement("a", "v", 1.0049)).not.toBe(hashMeasurement("a", "v", 1.0051));
  });

  it("ignores edge spaces, space runs and CRLF that normalizeCueText removes", () => {
    expect(hashMeasurement("  A   door opens.  ", "Joanna", 1)).toBe(
      hashMeasurement("A door opens.", "Joanna", 1),
    );
    expect(hashMeasurement("A door\r\nopens.", "Joanna", 1)).toBe(
      hashMeasurement("A door\nopens.", "Joanna", 1),
    );
  });

  it("changes with the text, the voice and the rate", () => {
    const base = hashMeasurement("A door opens.", "Joanna", 1);
    expect(hashMeasurement("A door closes.", "Joanna", 1)).not.toBe(base);
    expect(hashMeasurement("A door opens.", "Matthew", 1)).not.toBe(base);
    expect(hashMeasurement("A door opens.", "Joanna", 1.1)).not.toBe(base);
  });
});

// Moved from core/test/lifecycle.test.ts when the placeholder left core (BS-T08).
describe("hashMeasurement stability (moved from core)", () => {
  it("is stable and changes with text, voice and rate", () => {
    expect(hashMeasurement("a", "v", 1)).toBe(hashMeasurement("a", "v", 1));
    expect(hashMeasurement("a", "v", 1)).not.toBe(hashMeasurement("b", "v", 1));
    expect(hashMeasurement("a", "v", 1)).not.toBe(hashMeasurement("a", "w", 1));
    expect(hashMeasurement("a", "v", 1)).not.toBe(hashMeasurement("a", "v", 1.25));
  });

  it("does not collide when fields are shifted", () => {
    expect(hashMeasurement("a|b", "c", 1)).not.toBe(hashMeasurement("a", "b|c", 1));
  });
});

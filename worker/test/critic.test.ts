import { describe, expect, it } from "vitest";
import { err, ok } from "../../core/src/result";
import { BedrockDrafter, type ConverseClient } from "../src/drafter/bedrock";
import {
  CRITIC_CHECKS,
  CRITIC_RESULTS,
  criticOutputSchema,
  duplicationFinding,
  lengthFinding,
  reviewCue,
  shortenedCount,
  shortenedDraft,
} from "../src/drafter/critic";
import { FakeDrafter } from "../src/drafter/fake";
import type { DraftCue } from "../src/cues";

// REQ-CRT-001 to REQ-CRT-007, REQ-REV-006 (critic output), SA-021, A-07, A-08.

const ORIGINAL: DraftCue = {
  id: "c1",
  shotId: "shot-1",
  text: "A long description.",
  anchor: 1000,
  status: "draft",
  confidence: 0.7,
  source: "shot",
};

const twentyOneWords = Array.from({ length: 21 }, (_, i) => `w${i}`).join(" ");
const twentyWords = Array.from({ length: 20 }, (_, i) => `w${i}`).join(" ");

describe("closed enumerations (SA-021, REQ-CRT-002)", () => {
  it("lists exactly the four checks and four results", () => {
    expect([...CRITIC_CHECKS]).toEqual(["length", "continuity", "speculation", "duplication"]);
    expect([...CRITIC_RESULTS]).toEqual(["ok", "shorten", "rewrite", "reject"]);
  });

  it("rejects a check or result outside the lists", () => {
    const badCheck = criticOutputSchema.safeParse({
      findings: [{ check: "tone", result: "ok", note: "" }],
    });
    const badResult = criticOutputSchema.safeParse({
      findings: [{ check: "length", result: "approve", note: "" }],
    });
    expect(badCheck.success).toBe(false);
    expect(badResult.success).toBe(false);
  });

  it("allows at most eight findings, notes of 280 characters, and shortened text of 500", () => {
    const finding = { check: "length", result: "ok", note: "" } as const;
    expect(criticOutputSchema.safeParse({ findings: Array(8).fill(finding) }).success).toBe(true);
    expect(criticOutputSchema.safeParse({ findings: Array(9).fill(finding) }).success).toBe(false);
    expect(
      criticOutputSchema.safeParse({
        findings: [{ check: "length", result: "ok", note: "x".repeat(281) }],
      }).success,
    ).toBe(false);
    expect(criticOutputSchema.safeParse({ findings: [], shortened: "x".repeat(501) }).success).toBe(
      false,
    );
  });
});

describe("length and duplication checks (REQ-CRT-001, A-07)", () => {
  it("accepts 20 words and asks for a shorter cue at 21", () => {
    expect(lengthFinding(twentyWords)).toMatchObject({ check: "length", result: "ok" });
    expect(lengthFinding(twentyOneWords)).toMatchObject({ check: "length", result: "shorten" });
  });

  it("rejects a cue whose text matches a neighbor, ignoring case and spacing", () => {
    expect(duplicationFinding("A  Door opens.", ["a door opens."])).toMatchObject({
      check: "duplication",
      result: "reject",
    });
    expect(duplicationFinding("A door opens.", ["A window opens."])).toMatchObject({
      result: "ok",
    });
  });
});

describe("reviewCue (REQ-CRT-002, REQ-CRT-005)", () => {
  it("combines the code checks with the model findings and leaves the cue unchanged", async () => {
    const model = new FakeDrafter({
      critique: () =>
        ok({
          findings: [{ check: "speculation", result: "rewrite", note: "Names a motive." }],
          shortened: "A door opens.",
        }),
    });
    const before = structuredClone(ORIGINAL);
    const r = await reviewCue(model, ORIGINAL.text, ["A window opens."]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.findings.map((f) => `${f.check}:${f.result}`)).toEqual([
      "length:ok",
      "duplication:ok",
      "speculation:rewrite",
    ]);
    expect(r.value.shortened).toBe("A door opens.");
    expect(ORIGINAL).toEqual(before);
    expect(ORIGINAL.status).toBe("draft");
  });

  it("returns a model error as it is", async () => {
    const model = new FakeDrafter({ critique: () => err("E_VISION_INVALID", "bad") });
    expect(await reviewCue(model, "A door.", [])).toEqual(err("E_VISION_INVALID", "bad"));
  });
});

describe("shortened drafts (REQ-CRT-006, REQ-CRT-007, A-08)", () => {
  it("makes a draft with status draft that replaces the original", () => {
    const r = shortenedDraft(ORIGINAL, "A door opens.", 0, "c2");
    expect(r).toEqual(
      ok({
        id: "c2",
        shotId: "shot-1",
        text: "A door opens.",
        anchor: 1000,
        status: "draft",
        confidence: 0.7,
        source: "shot",
        replacesCueId: "c1",
      }),
    );
  });

  it("refuses a third shortened draft for the same cue", () => {
    const cues: DraftCue[] = [
      { ...ORIGINAL, id: "a", replacesCueId: "c1" },
      { ...ORIGINAL, id: "b", replacesCueId: "c1" },
    ];
    expect(shortenedCount(cues, "c1")).toBe(2);
    expect(shortenedDraft(ORIGINAL, "A door.", shortenedCount(cues, "c1"), "c3")).toMatchObject({
      ok: false,
      error: { code: "E_CAP_EXCEEDED" },
    });
  });

  it("refuses a shortened text that is still over the word limit", () => {
    expect(shortenedDraft(ORIGINAL, twentyOneWords, 0, "c2")).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });
});

describe("critic over the Bedrock adapter (REQ-CRT-004, REQ-SEC-014)", () => {
  function clientReplying(text: string): ConverseClient {
    return { converse: async () => text };
  }

  it("returns the validated critic output", async () => {
    const reply = JSON.stringify({
      findings: [{ check: "continuity", result: "ok", note: "Fits." }],
    });
    const drafter = new BedrockDrafter({
      modelId: "m",
      client: clientReplying(reply),
      loadImage: async () => new Uint8Array(),
    });
    const r = await drafter.critique({ text: "A door.", neighbors: [] });
    expect(r).toEqual(ok({ findings: [{ check: "continuity", result: "ok", note: "Fits." }] }));
  });

  it("rejects critic output with an unknown key, such as a status (audit finding 10)", async () => {
    const reply = JSON.stringify({
      findings: [{ check: "continuity", result: "ok", note: "Fits." }],
      status: "approved",
    });
    const drafter = new BedrockDrafter({
      modelId: "m",
      client: clientReplying(reply),
      loadImage: async () => new Uint8Array(),
    });
    const r = await drafter.critique({ text: "A door.", neighbors: [] });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_INVALID" } });
  });

  it("returns E_VISION_INVALID for output that is not the critic schema", async () => {
    const drafter = new BedrockDrafter({
      modelId: "m",
      client: clientReplying('{"findings":[{"check":"tone","result":"ok","note":""}]}'),
      loadImage: async () => new Uint8Array(),
    });
    const r = await drafter.critique({ text: "A door.", neighbors: [] });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_INVALID" } });
  });
});

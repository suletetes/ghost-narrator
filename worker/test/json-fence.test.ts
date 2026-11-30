import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseModelJson, unwrapJsonFence } from "../src/drafter/bedrock";

const schema = z.object({ text: z.string().min(1) }).strict();

describe("model JSON fence", () => {
  it("accepts bare JSON", () => {
    expect(parseModelJson('{"text":"A door."}', schema)).toEqual({ text: "A door." });
  });

  it("unwraps a json code fence before strict parsing", () => {
    const fenced = '```json\n{"text":"A door."}\n```';
    expect(unwrapJsonFence(fenced)).toBe('{"text":"A door."}');
    expect(parseModelJson(fenced, schema)).toEqual({ text: "A door." });
  });

  it("unwraps a plain code fence", () => {
    expect(parseModelJson('```\n{"text":"A door."}\n```', schema)).toEqual({ text: "A door." });
  });

  it("still rejects invalid JSON and extra keys", () => {
    expect(
      parseModelJson('```json\n{"text":"A door.", "status":"approved"}\n```', schema),
    ).toBeNull();
    expect(parseModelJson("```json\nnot json\n```", schema)).toBeNull();
  });
});

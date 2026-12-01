import { describe, expect, it, vi } from "vitest";
import { converseClientFrom } from "../src/drafter/bedrock";

// G6: every Converse response carries token usage. Logging it as a structured line lets a real
// run's Bedrock cost be computed from CloudWatch without billing access to the Bedrock account.
// No key, account id, prompt or cue text appears in the log line.

describe("Bedrock usage logging (G6)", () => {
  it("logs model and token counts from the Converse response", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const fake = {
      send: async () => ({
        output: { message: { content: [{ text: "ok" }] } },
        usage: { inputTokens: 538, outputTokens: 12, totalTokens: 550 },
      }),
    };
    const client = converseClientFrom(fake as never);
    const text = await client.converse(
      { modelId: "amazon.nova-lite-v1:0", messages: [] },
      { signal: new AbortController().signal },
    );
    expect(text).toBe("ok");
    expect(spy).toHaveBeenCalledWith(
      "BEDROCK_USAGE model=amazon.nova-lite-v1:0 input=538 output=12 total=550",
    );
    spy.mockRestore();
  });

  it("does not log prompt text or keys", async () => {
    const lines: string[] = [];
    const spy = vi.spyOn(console, "info").mockImplementation((line) => lines.push(String(line)));
    const fake = {
      send: async () => ({
        output: { message: { content: [{ text: "ok" }] } },
        usage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 },
      }),
    };
    const client = converseClientFrom(fake as never);
    await client.converse(
      {
        modelId: "m",
        system: [{ text: "SECRET PROMPT" }],
        messages: [{ role: "user", content: [{ text: "SECRET DATA" }] }],
      },
      { signal: new AbortController().signal },
    );
    expect(lines.join("\n")).not.toContain("SECRET");
    spy.mockRestore();
  });
});

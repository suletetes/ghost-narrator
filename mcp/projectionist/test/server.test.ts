import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PROJECTIONIST_TOOLS, createContext, createServer } from "../src/index";
import {
  detectShotsInput,
  detectSpeechInput,
  extractFramesInput,
  readTitleCardsInput,
} from "../src/schemas";

// REQ-MCP-001, REQ-MCP-003, REQ-MCP-008. AC-MCP-11.

describe("projectionist server", () => {
  let workdir: string;
  let client: Client;

  beforeAll(async () => {
    workdir = mkdtempSync(join(tmpdir(), "projectionist-server-"));
    const context = await createContext({ workdir });
    const server = createServer(context);
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    client = new Client({ name: "server-test", version: "0.0.0" });
    await client.connect(clientSide);
  });

  afterAll(async () => {
    await client.close();
    rmSync(workdir, { recursive: true, force: true });
  });

  it("lists exactly four tools over the MCP protocol", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      ["detect_shots", "detect_speech", "extract_frames", "read_title_cards"].sort(),
    );
    expect(PROJECTIONIST_TOOLS).toHaveLength(4);
  });

  it("gives each tool a JSON Schema object that rejects unknown properties", async () => {
    const { tools } = await client.listTools();
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(tool.description?.length ?? 0).toBeGreaterThan(20);
    }
  });

  it("gives every path property the minimum length the zod schema enforces", async () => {
    const { tools } = await client.listTools();
    for (const tool of tools) {
      const properties = tool.inputSchema.properties as Record<string, { minLength?: number }>;
      expect(properties.path?.minLength, tool.name).toBe(1);
    }
  });

  it("states that the output is an automatic measurement in every tool description", async () => {
    const { tools } = await client.listTools();
    for (const tool of tools.filter((t) => t.name !== "read_title_cards")) {
      expect(tool.description).toMatch(/can be wrong/);
    }
  });

  it("states in the extract_frames JSON Schema that exactly one of times or shotIds is given", async () => {
    const { tools } = await client.listTools();
    const extract = tools.find((tool) => tool.name === "extract_frames");
    const constraints = (extract?.inputSchema.allOf ?? []) as unknown[];
    expect(constraints).toContainEqual({
      oneOf: [{ required: ["times"] }, { required: ["shotIds"] }],
    });
  });

  it("names the provider and the cost in the read_title_cards description", async () => {
    const { tools } = await client.listTools();
    const card = tools.find((tool) => tool.name === "read_title_cards");
    expect(card?.description).toMatch(/Amazon Bedrock/);
    expect(card?.description).toMatch(/cost money/);
  });
});

describe("tool input schemas (projectionist-mcp design 4)", () => {
  it("detect_shots takes exactly one of path or catalogId, with defaults 0.25 and 1000", () => {
    expect(detectShotsInput.parse({ path: "a.mp4" })).toEqual({
      path: "a.mp4",
      threshold: 0.25,
      mergeWindowMs: 1000,
    });
    expect(detectShotsInput.safeParse({}).success).toBe(false);
    expect(detectShotsInput.safeParse({ path: "a.mp4", catalogId: "clip" }).success).toBe(false);
  });

  it("rejects unknown properties and out-of-range values", () => {
    expect(detectShotsInput.safeParse({ path: "a.mp4", extra: 1 }).success).toBe(false);
    expect(detectShotsInput.safeParse({ path: "a.mp4", threshold: 0.01 }).success).toBe(false);
    expect(detectShotsInput.safeParse({ path: "a.mp4", mergeWindowMs: 10001 }).success).toBe(false);
    expect(detectShotsInput.safeParse({ catalogId: "Bad_ID" }).success).toBe(false);
    expect(detectShotsInput.safeParse({ catalogId: "clip\n" }).success).toBe(false);
  });

  it("detect_speech defaults to -30 dB and 500 ms", () => {
    expect(detectSpeechInput.parse({ path: "a.mp4" })).toMatchObject({
      noiseDb: -30,
      minSilenceMs: 500,
    });
    expect(detectSpeechInput.safeParse({ path: "a.mp4", noiseDb: 0 }).success).toBe(false);
  });

  it("extract_frames takes times or shotIds, at most 50 entries, and a width from 160 to 1920", () => {
    expect(extractFramesInput.safeParse({ path: "a.mp4", times: [0, 1000] }).success).toBe(true);
    expect(extractFramesInput.safeParse({ path: "a.mp4", shotIds: ["shot-1"] }).success).toBe(true);
    expect(
      extractFramesInput.safeParse({ path: "a.mp4", times: [1], shotIds: ["shot-1"] }).success,
    ).toBe(false);
    expect(
      extractFramesInput.safeParse({
        path: "a.mp4",
        times: Array.from({ length: 51 }, (_, i) => i),
      }).success,
    ).toBe(false);
    expect(
      extractFramesInput.safeParse({ path: "a.mp4", times: [1], maxWidth: 4000 }).success,
    ).toBe(false);
  });

  it("read_title_cards defaults blackMinMs to 1000", () => {
    expect(readTitleCardsInput.parse({ path: "a.mp4" })).toEqual({
      path: "a.mp4",
      blackMinMs: 1000,
    });
    expect(readTitleCardsInput.safeParse({ path: "a.mp4", blackMinMs: 50 }).success).toBe(false);
  });
});

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { build } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// REQ-MCP-001. Starts the same bundle that `npm run build` writes, over stdio, and lists the tools.

const BANNER =
  "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);";

describe("bundled server over stdio (projectionist-mcp REQ-MCP-001)", () => {
  let outDir: string;
  let bundle: string;
  let client: Client | undefined;

  beforeAll(async () => {
    outDir = mkdtempSync(join(tmpdir(), "pm-bundle-"));
    bundle = join(outDir, "index.js");
    await build({
      entryPoints: [fileURLToPath(new URL("../src/index.ts", import.meta.url))],
      bundle: true,
      platform: "node",
      format: "esm",
      target: "node22",
      banner: { js: BANNER },
      outfile: bundle,
      logLevel: "silent",
    });
  }, 120_000);

  afterAll(async () => {
    await client?.close();
    rmSync(outDir, { recursive: true, force: true });
  });

  it("starts over stdio and lists exactly the four tools", async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [bundle],
      env: { WORKDIR: outDir, PATH: process.env.PATH ?? "" },
      stderr: "ignore",
    });
    client = new Client({ name: "stdio-test", version: "0.0.0" });
    await client.connect(transport);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      ["detect_shots", "detect_speech", "extract_frames", "read_title_cards"].sort(),
    );
  }, 60_000);
});

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ProcessRunner } from "@ghost-narrator/worker";
import { createContext, createServer } from "../src/index";
import { failure, guardCall, success } from "../src/errors";
import type { ToolContext } from "../src/context";
import { runDetectShots } from "../src/tools/detectShots";

// REQ-MCP-003, REQ-MCP-004, REQ-SHT-006, REQ-MCP-008, REQ-MCP-009, REQ-SHT-007. AC-MCP-11, AC-MCP-12.

function bodyOf(result: { content: unknown }): Record<string, unknown> {
  const [part] = result.content as { text: string }[];
  return JSON.parse(part?.text ?? "{}") as Record<string, unknown>;
}

describe("result shapes", () => {
  it("wraps an error as { error: { code, message } } with isError set", () => {
    const result = failure("E_NOT_FOUND", "The file was not found.");
    expect(result.isError).toBe(true);
    expect(bodyOf(result)).toEqual({
      error: { code: "E_NOT_FOUND", message: "The file was not found." },
    });
  });

  it("adds schemaVersion to every successful result", () => {
    const result = success({ frames: [] });
    expect(result.isError).toBeUndefined();
    expect(bodyOf(result)).toEqual({ schemaVersion: 1, frames: [] });
  });
});

describe("guardCall (AC-MCP-11, AC-MCP-12)", () => {
  it("returns E_FFMPEG when the call runs past its time limit", async () => {
    const started = Date.now();
    const result = await guardCall(() => new Promise<never>(() => {}), 30);
    expect(bodyOf(result)).toMatchObject({ error: { code: "E_FFMPEG" } });
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("returns E_FFMPEG with a fixed message when the call throws, with no stack trace", async () => {
    const result = await guardCall(async () => {
      throw new Error("internal detail at /secret/path/file.ts:10");
    }, 1000);
    const text = JSON.stringify(bodyOf(result));
    expect(bodyOf(result)).toMatchObject({
      error: { code: "E_FFMPEG", message: "The media step failed." },
    });
    expect(text).not.toContain("secret");
    expect(text).not.toContain(".ts");
  });

  it("passes a normal result through unchanged", async () => {
    const result = await guardCall(async () => success({ ok: 1 }), 1000);
    expect(bodyOf(result)).toEqual({ schemaVersion: 1, ok: 1 });
  });

  it("maps a thrown RangeError to E_VALIDATION (BUG-049)", async () => {
    const result = await guardCall(async () => {
      throw new RangeError("argument out of range");
    }, 1000);
    expect(bodyOf(result)).toMatchObject({ error: { code: "E_VALIDATION" } });
  });

  it("aborts the work signal when the request is cancelled (BUG-037)", async () => {
    const cancellation = new AbortController();
    let seen: AbortSignal | undefined;
    const pending = guardCall(
      async (signal): Promise<never> => {
        seen = signal;
        return new Promise<never>(() => {});
      },
      1000,
      cancellation.signal,
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    cancellation.abort();
    const result = await pending;
    expect(seen?.aborted).toBe(true);
    expect(bodyOf(result)).toMatchObject({ error: { code: "E_FFMPEG" } });
  });
});

describe("ffmpeg failures (AC-MCP-12)", () => {
  let workdir: string;

  beforeAll(() => {
    workdir = mkdtempSync(join(tmpdir(), "pm-errors-"));
  });

  afterAll(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("maps a runner that always fails to E_FFMPEG and names the stage, not the path", async () => {
    const failing: ProcessRunner = async () => {
      throw new Error(`exit 1 for ${workdir}`);
    };
    const context: ToolContext = { workdir, runner: failing, toolTimeoutMs: 60_000 };
    writeFileSync(join(workdir, "clip.mp4"), "x");
    const result = await runDetectShots(
      { path: "clip.mp4", threshold: 0.25, mergeWindowMs: 1000 },
      context,
    );
    const body = bodyOf(result);
    expect(body).toMatchObject({ error: { code: "E_FFMPEG" } });
    expect((body.error as { message: string }).message).toContain("probe failed");
    expect(JSON.stringify(body)).not.toContain(workdir);
  });

  it("returns E_FFMPEG within the tool limit when ffmpeg never answers", async () => {
    writeFileSync(join(workdir, "slow.mp4"), "x");
    const hanging: ProcessRunner = () => new Promise(() => {});
    const context = await createContext({ workdir, runner: hanging, toolTimeoutMs: 50 });
    const server = createServer(context);
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    const client = new Client({ name: "timeout-test", version: "0.0.0" });
    await client.connect(clientSide);
    try {
      const started = Date.now();
      const result = await client.callTool({
        name: "detect_shots",
        arguments: { path: "slow.mp4" },
      });
      expect(result.isError).toBe(true);
      expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "{}")).toMatchObject({
        error: { code: "E_FFMPEG" },
      });
      expect(Date.now() - started).toBeLessThan(5000);
    } finally {
      await client.close();
    }
  });

  it("starts no ffmpeg retry once the tool call's time limit has passed (AC-MCP-12, REQ-MCP-009)", async () => {
    writeFileSync(join(workdir, "late.mp4"), "x");
    let runs = 0;
    const failsLate: ProcessRunner = () => {
      runs += 1;
      return new Promise((_resolve, reject) => {
        setTimeout(() => reject(new Error("exit 1")), 150);
      });
    };
    const context: ToolContext = { workdir, runner: failsLate, toolTimeoutMs: 100 };
    const result = await guardCall(
      (signal) =>
        runDetectShots(
          { path: "late.mp4", threshold: 0.25, mergeWindowMs: 1000 },
          { ...context, signal },
        ),
      100,
    );
    expect(bodyOf(result)).toMatchObject({ error: { code: "E_FFMPEG" } });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(runs).toBe(1);
  });

  it("answers an inherited object key such as constructor with E_NOT_FOUND, not a media error", async () => {
    const context = await createContext({ workdir });
    const server = createServer(context);
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    const client = new Client({ name: "inherited-test", version: "0.0.0" });
    await client.connect(clientSide);
    try {
      for (const name of ["constructor", "toString", "__proto__"]) {
        const result = await client.callTool({ name, arguments: {} });
        expect(result.isError).toBe(true);
        expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "{}")).toMatchObject({
          error: { code: "E_NOT_FOUND" },
        });
      }
    } finally {
      await client.close();
    }
  });

  it("answers an unknown tool name with E_NOT_FOUND and does not throw", async () => {
    const context = await createContext({ workdir });
    const server = createServer(context);
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    const client = new Client({ name: "unknown-test", version: "0.0.0" });
    await client.connect(clientSide);
    try {
      const result = await client.callTool({ name: "delete_everything", arguments: {} });
      expect(result.isError).toBe(true);
      expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "{}")).toMatchObject({
        error: { code: "E_NOT_FOUND" },
      });
    } finally {
      await client.close();
    }
  });
});

// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { openRoute } from "../lib/api";
import { MemoryRepository } from "../lib/repository/memory";
import { DuplicateDecisionError, VersionConflictError } from "../lib/repository/types";
import { withRoute } from "../lib/route";

describe("withRoute (audit finding 13)", () => {
  it("turns an unexpected error into E_INTERNAL JSON with a correlation id and no message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const route = withRoute(async () => {
      throw new TypeError("secret detail /var/task/x.js");
    });
    const res = await route();
    expect(res.status).toBe(500);
    const body = (await res.json()) as {
      error: { code: string; message: string; correlationId: string };
    };
    expect(body.error.code).toBe("E_INTERNAL");
    expect(body.error.correlationId).toMatch(/\S/);
    expect(JSON.stringify(body)).not.toContain("secret");
    expect(log.mock.calls[0]?.[0]).toContain("TypeError");
    expect(String(log.mock.calls[0]?.[0])).not.toContain("secret");
    log.mockRestore();
  });

  it("maps a version conflict and a repeated decision to 409", async () => {
    const conflict = await withRoute(async () => {
      throw new VersionConflictError();
    })();
    expect(conflict.status).toBe(409);
    const duplicate = await withRoute(async () => {
      throw new DuplicateDecisionError("d1");
    })();
    expect(duplicate.status).toBe(409);
  });

  it("passes a normal response through unchanged", async () => {
    const res = await withRoute(async () => new Response("ok", { status: 201 }))();
    expect(res.status).toBe(201);
  });
});

describe("openRoute without S3_BUCKET", () => {
  it("opens the route and only fails when storage is used", async () => {
    vi.stubEnv("S3_BUCKET", "");
    vi.stubEnv("BOOTH_MOCK", "0");
    const opened = await openRoute(new Request("http://localhost/api/x"), {
      repo: new MemoryRepository(),
    });
    expect(opened.ok).toBe(true);
    if (opened.ok) expect(() => opened.value.storage).toThrow(/S3_BUCKET/);
    vi.unstubAllEnvs();
  });
});

import { describe, expect, it } from "vitest";
import { z } from "zod";
import { STATUS_BY_CODE, errorResponse, parseBody, requireEmptyBody } from "../lib/http";
import type { ErrorCode } from "@ghost-narrator/core";

const schema = z.object({ title: z.string().min(1).max(120) }).strict();

function jsonRequest(body: string, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  });
}

describe("errorResponse", () => {
  it("returns the error object with code, message and correlation id", async () => {
    const res = errorResponse("E_NOT_FOUND", "Project not found.", "corr-1");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: "E_NOT_FOUND", message: "Project not found.", correlationId: "corr-1" },
    });
  });

  it("generates a correlation id when none is passed", async () => {
    const body = (await errorResponse("E_VALIDATION", "Bad.").json()) as {
      error: { correlationId: string };
    };
    expect(body.error.correlationId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("sends no-store so an error is never cached", () => {
    expect(errorResponse("E_VALIDATION", "Bad.").headers.get("Cache-Control")).toBe("no-store");
  });

  it("maps the status codes of booth design 6", () => {
    expect(STATUS_BY_CODE.E_VALIDATION).toBe(400);
    expect(STATUS_BY_CODE.E_AUTH_INVITE).toBe(401);
    expect(STATUS_BY_CODE.E_SESSION_EXPIRED).toBe(401);
    expect(STATUS_BY_CODE.E_NOT_FOUND).toBe(404);
    expect(STATUS_BY_CODE.E_STATE_ILLEGAL_TRANSITION).toBe(409);
    expect(STATUS_BY_CODE.E_EXPORT_BLOCKED).toBe(409);
    expect(STATUS_BY_CODE.E_MEASURE_STALE).toBe(409);
    expect(STATUS_BY_CODE.E_PAUSE_DOES_NOT_FIT).toBe(409);
    expect(STATUS_BY_CODE.E_VERSION_CONFLICT).toBe(409);
    expect(STATUS_BY_CODE.E_CAP_EXCEEDED).toBe(429);
    expect(STATUS_BY_CODE.E_RATE_LIMITED).toBe(429);
    expect(STATUS_BY_CODE.E_AUDIO_UNAVAILABLE).toBe(503);
    expect(STATUS_BY_CODE.E_POLLY).toBe(502);
    expect(STATUS_BY_CODE.E_RUN_TIMEOUT).toBe(502);
    expect(STATUS_BY_CODE.E_INGEST_TOO_LARGE).toBe(422);
  });

  it("has a status for every error code in the taxonomy", () => {
    const codes: ErrorCode[] = Object.keys(STATUS_BY_CODE) as ErrorCode[];
    for (const code of codes) expect(STATUS_BY_CODE[code], code).toBeGreaterThanOrEqual(400);
  });
});

describe("parseBody", () => {
  it("accepts a valid body", async () => {
    const r = await parseBody(schema, jsonRequest('{"title":"Clip"}'), 4096);
    expect(r).toEqual({ ok: true, value: { title: "Clip" } });
  });

  it("refuses a body over the byte bound from the declared length", async () => {
    const r = await parseBody(
      schema,
      jsonRequest('{"title":"Clip"}', { "content-length": "99999" }),
      100,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("E_VALIDATION");
  });

  it("refuses a body over the byte bound when no length is declared", async () => {
    const big = JSON.stringify({ title: "x".repeat(200) });
    const r = await parseBody(schema, jsonRequest(big), 100);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("E_VALIDATION");
  });

  it("stops reading a body with no declared length once it passes the bound (REQ-SEC-005)", async () => {
    // A stream of 1000 chunks of 1 KB, with no content-length. A bound of 4 KB must stop the read early.
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulled >= 1000) {
          controller.close();
          return;
        }
        pulled += 1;
        controller.enqueue(new TextEncoder().encode("x".repeat(1024)));
      },
    });
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
      duplex: "half",
    } as RequestInit);
    const r = await parseBody(schema, request, 4096);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("E_VALIDATION");
    expect(pulled).toBeLessThan(20);
  });

  it("refuses invalid JSON", async () => {
    const r = await parseBody(schema, jsonRequest("{not json"), 4096);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toBe("Request body is not valid JSON.");
  });

  it("refuses a field outside the schema bounds and names only the field", async () => {
    const r = await parseBody(schema, jsonRequest('{"title":""}'), 4096);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe("E_VALIDATION");
      expect(r.error.message).toBe('Field "title" is not valid.');
    }
  });

  it("refuses unknown fields with the strict schema", async () => {
    const r = await parseBody(
      schema,
      jsonRequest('{"title":"Clip","actor":"visitor:000000"}'),
      4096,
    );
    expect(r.ok).toBe(false);
  });

  it("treats an empty body as an empty object for the schema to judge", async () => {
    const optional = z.object({ retry: z.boolean().optional() }).strict();
    const r = await parseBody(
      optional,
      new Request("http://localhost/x", { method: "POST" }),
      8192,
    );
    expect(r).toEqual({ ok: true, value: {} });
  });
});

describe("requireEmptyBody", () => {
  it("accepts a request with no body", async () => {
    const r = await requireEmptyBody(new Request("http://localhost/x", { method: "POST" }));
    expect(r.ok).toBe(true);
  });

  it("refuses any body", async () => {
    const r = await requireEmptyBody(jsonRequest("{}"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("E_VALIDATION");
  });
});

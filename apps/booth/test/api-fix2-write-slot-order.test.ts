// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as cancel } from "../app/api/projects/[id]/analyze/cancel/route";
import { POST as shorten } from "../app/api/projects/[id]/cues/[cueId]/shorten/route";
import { acceptInvite } from "../lib/gate";
import { getRepository } from "../lib/repository";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-21T12:00:00.000Z");

async function describerCookie(): Promise<string> {
  const repo = getRepository();
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok || visitor.value.newToken === null) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return `__Host-gn_session=${visitor.value.newToken}`;
}

beforeEach(() => {
  vi.stubEnv("DDB_TABLE", "");
  vi.stubEnv("S3_BUCKET", "ghost-narrator-test");
  vi.stubEnv("BOOTH_MOCK", "0");
});
afterEach(() => vi.unstubAllEnvs());

function writeClaims(spy: { mock: { calls: unknown[][] } }): string[] {
  return spy.mock.calls.map((call) => String(call[0])).filter((key) => key.startsWith("WRITE#"));
}

describe("validate before claiming a write slot (audit findings 5 and 7)", () => {
  it("cancel refuses a non-empty body without claiming a write slot", async () => {
    const cookie = await describerCookie();
    const spy = vi.spyOn(getRepository(), "claimCounter");
    const res = await cancel(
      new Request("http://localhost/api/cancel", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: "{}",
      }),
      { params: Promise.resolve({ id: "a".repeat(32) }) },
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("E_VALIDATION");
    expect(writeClaims(spy)).toEqual([]);
    spy.mockRestore();
  });

  it("cancel refuses a malformed id without claiming a write slot", async () => {
    const cookie = await describerCookie();
    const spy = vi.spyOn(getRepository(), "claimCounter");
    const res = await cancel(
      new Request("http://localhost/api/cancel", { method: "POST", headers: { cookie } }),
      { params: Promise.resolve({ id: "bad" }) },
    );
    expect(res.status).toBe(404);
    expect(writeClaims(spy)).toEqual([]);
    spy.mockRestore();
  });

  it("shorten refuses a malformed id before a non-empty body and claims no slot", async () => {
    const cookie = await describerCookie();
    const spy = vi.spyOn(getRepository(), "claimCounter");
    const res = await shorten(
      new Request("http://localhost/api/shorten", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: "{}",
      }),
      { params: Promise.resolve({ id: "bad", cueId: "c1" }) },
    );
    expect(res.status).toBe(404);
    expect(writeClaims(spy)).toEqual([]);
    spy.mockRestore();
  });

  it("every route with refuseOverWriteLimit validates input first", () => {
    const routes = [
      "projects/route.ts",
      "projects/[id]/route.ts",
      "projects/[id]/analyze/route.ts",
      "projects/[id]/analyze/cancel/route.ts",
      "projects/[id]/upload-url/route.ts",
      "projects/[id]/schedule/route.ts",
      "projects/[id]/export/route.ts",
      "projects/[id]/cues/[cueId]/shorten/route.ts",
    ];
    const validations = [
      "parseBody(",
      "requireEmptyBody(",
      "PROJECT_ID_PATTERN.test(",
      "CUE_ID_PATTERN.test(",
    ];
    for (const route of routes) {
      const source = readFileSync(join(process.cwd(), "apps/booth/app/api", route), "utf8");
      // A file can hold several handlers; only the handler that claims a slot matters here.
      const handler = source
        .split("async function handle")
        .find((part) => part.includes("refuseOverWriteLimit("));
      expect(handler, `${route} must claim a write slot`).toBeDefined();
      const claimAt = handler?.lastIndexOf("refuseOverWriteLimit(") ?? -1;
      for (const validation of validations) {
        const at = handler?.indexOf(validation) ?? -1;
        if (at !== -1) {
          expect(
            claimAt,
            `${route}: ${validation} must come before the write claim`,
          ).toBeGreaterThan(at);
        }
      }
    }
  });
});

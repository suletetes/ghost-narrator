// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as shorten } from "../app/api/projects/[id]/cues/[cueId]/shorten/route";
import { acceptInvite } from "../lib/gate";
import { getRepository } from "../lib/repository";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-13T12:00:30.000Z");

async function describerCookie(): Promise<string> {
  const repo = getRepository();
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok || visitor.value.newToken === null) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return `__Host-gn_session=${visitor.value.newToken}`;
}

const PARAMS = { params: Promise.resolve({ id: "a".repeat(32), cueId: "c1" }) };

describe("shorten route takes no body (booth design 6.2)", () => {
  beforeEach(() => {
    // An empty DDB_TABLE keeps the in-memory repository the routes share. S3_BUCKET is read by openRoute.
    vi.stubEnv("DDB_TABLE", "");
    vi.stubEnv("S3_BUCKET", "ghost-narrator-test");
  });

  it("refuses a request body with E_VALIDATION before any work starts", async () => {
    const cookie = await describerCookie();
    const res = await shorten(
      new Request("http://localhost/api/shorten", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: "{}",
      }),
      PARAMS,
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("E_VALIDATION");
  });

  it("accepts an empty body and reaches the project check", async () => {
    const cookie = await describerCookie();
    const res = await shorten(
      new Request("http://localhost/api/shorten", { method: "POST", headers: { cookie } }),
      PARAMS,
    );
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("E_NOT_FOUND");
  });
});

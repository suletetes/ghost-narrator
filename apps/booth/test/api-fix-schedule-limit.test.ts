// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as schedule } from "../app/api/projects/[id]/schedule/route";
import { acceptInvite } from "../lib/gate";
import { MemoryRepository } from "../lib/repository/memory";
import { resolveSession } from "../lib/session";
import { WRITES_PER_MINUTE } from "../lib/transition";

const repoHolder = vi.hoisted(() => ({ repo: null as unknown }));
vi.mock("../lib/repository", () => ({ getRepository: () => repoHolder.repo }));

const NOW = new Date("2026-11-20T12:00:30.000Z");
const PARAMS = { params: Promise.resolve({ id: "a".repeat(32) }) };

async function describerCookie(): Promise<string> {
  const repo = repoHolder.repo as MemoryRepository;
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok || !visitor.value.newToken) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return `__Host-gn_session=${visitor.value.newToken}`;
}

const request = (cookie: string) =>
  schedule(
    new Request("http://localhost/api/schedule", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: "{}",
    }),
    PARAMS,
  );

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("F12: POST schedule is write-limited", () => {
  it("refuses after the write budget and sends Retry-After", async () => {
    repoHolder.repo = new MemoryRepository();
    vi.stubEnv("BOOTH_MOCK", "0");
    const cookie = await describerCookie();
    for (let i = 0; i < WRITES_PER_MINUTE; i++) {
      // No project is stored, so a permitted request reaches the project check with 404.
      expect((await request(cookie)).status).toBe(404);
    }
    const blocked = await request(cookie);
    expect(blocked.status).toBe(429);
    expect(((await blocked.json()) as { error: { code: string } }).error.code).toBe(
      "E_RATE_LIMITED",
    );
    expect(blocked.headers.get("retry-after")).toBe("60");
  });

  it("a visitor is refused before any write counter is spent", async () => {
    repoHolder.repo = new MemoryRepository();
    vi.stubEnv("BOOTH_MOCK", "0");
    const res = await schedule(
      new Request("http://localhost/api/schedule", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
      PARAMS,
    );
    expect(res.status).toBe(401);
  });
});

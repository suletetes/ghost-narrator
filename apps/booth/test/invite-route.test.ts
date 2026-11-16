// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorResponse } from "../lib/http";
import { MemoryRepository } from "../lib/repository/memory";
import { resolveSession } from "../lib/session";

const repoHolder = vi.hoisted(() => ({ repo: null as unknown }));
vi.mock("../lib/repository", () => ({ getRepository: () => repoHolder.repo }));

import { POST as invite } from "../app/api/session/invite/route";
import { INVITE_ATTEMPTS_PER_ADDRESS_MINUTE } from "../lib/invite";

const CODE = "correct-horse-battery-staple";

function attempt(code: string, address = "203.0.113.7") {
  return invite(
    new Request("http://localhost/api/session/invite", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": address },
      body: JSON.stringify({ inviteCode: code }),
    }),
  );
}

afterEach(() => vi.unstubAllEnvs());

describe("invite route (audit findings 5 and 6)", () => {
  it("accepts the right code and sets a session cookie", async () => {
    repoHolder.repo = new MemoryRepository();
    vi.stubEnv("INVITE_CODE", CODE);
    vi.stubEnv("BOOTH_MOCK", "0");
    const res = await attempt(CODE);
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/gn_session=/);
  });

  it("refuses more than the per-address limit in one minute, even with fresh sessions", async () => {
    repoHolder.repo = new MemoryRepository();
    vi.stubEnv("INVITE_CODE", CODE);
    vi.stubEnv("BOOTH_MOCK", "0");
    for (let i = 0; i < INVITE_ATTEMPTS_PER_ADDRESS_MINUTE; i++) {
      expect((await attempt("wrong")).status).toBe(401);
    }
    const blocked = await attempt(CODE);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect((await attempt(CODE, "198.51.100.2")).status).toBe(200);
  });

  it("accepts no code when INVITE_CODE is shorter than 16 characters", async () => {
    repoHolder.repo = new MemoryRepository();
    vi.stubEnv("INVITE_CODE", "short");
    vi.stubEnv("BOOTH_MOCK", "0");
    const res = await attempt("short");
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { message: string } }).error.message).toMatch(
      /turned off/,
    );
  });
});

describe("session reads and expiry", () => {
  it("stores no session for a read without a cookie", async () => {
    const repo = new MemoryRepository();
    const put = vi.spyOn(repo, "putSession");
    const r = await resolveSession(new Request("http://localhost/"), repo, new Date(), {
      persist: false,
    });
    expect(r.ok && r.value.newToken).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it("clears the cookie when the session has expired", () => {
    const res = errorResponse("E_SESSION_EXPIRED", "Expired.", "c1");
    expect(res.headers.get("set-cookie")).toMatch(/gn_session=;.*Max-Age=0/);
  });
});

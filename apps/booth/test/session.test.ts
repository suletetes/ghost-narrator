// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MemoryRepository } from "../lib/repository/memory";
import {
  auditActorLabel,
  markDescriber,
  resolveSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  sessionCookie,
} from "../lib/session";

describe("expired session cookie (design 6.1, REQ-SEC-025)", () => {
  it("a describer cookie past its 30 days returns E_SESSION_EXPIRED", async () => {
    const repo = new MemoryRepository();
    const start = new Date("2026-11-13T12:00:00.000Z");
    const first = await resolveSession(new Request("http://localhost/"), repo, start);
    if (!first.ok || !first.value.newToken) throw new Error("setup failed");
    const marked = await markDescriber(repo, first.value.session);
    if (!marked.ok) throw new Error("setup failed");
    const later = new Date(start.getTime() + (SESSION_MAX_AGE_SECONDS + 1) * 1000);
    const cookie = `__Host-gn_session=${first.value.newToken}`;
    const resolved = await resolveSession(
      new Request("http://localhost/", { headers: { cookie } }),
      repo,
      later,
    );
    expect(resolved.ok).toBe(false);
    if (resolved.ok) return;
    expect(resolved.error.code).toBe("E_SESSION_EXPIRED");
  });
});

describe("auditActorLabel (REQ-AUD-001, AC-AUTH-1)", () => {
  it("is the class and the first six hex characters of SHA-256 of the session id", () => {
    // sha256("known-session") begins e1c699 (checked with node:crypto).
    expect(auditActorLabel({ id: "known-session", class: "describer" })).toEqual({
      ok: true,
      value: "describer:e1c699",
    });
    expect(auditActorLabel({ id: "known-session", class: "visitor" })).toEqual({
      ok: true,
      value: "visitor:e1c699",
    });
  });
});

describe("session cookie attributes", () => {
  it("uses the __Host- prefix with Secure, Path=/ and no Domain, as the prefix requires", () => {
    const cookie = sessionCookie("a".repeat(43));
    expect(SESSION_COOKIE.startsWith("__Host-")).toBe(true);
    expect(cookie.startsWith(`${SESSION_COOKIE}=`)).toBe(true);
    const parts = cookie.split("; ");
    expect(parts).toContain("Secure");
    expect(parts).toContain("Path=/");
    expect(parts).toContain("HttpOnly");
    expect(parts.some((p) => p.toLowerCase().startsWith("domain="))).toBe(false);
  });
});

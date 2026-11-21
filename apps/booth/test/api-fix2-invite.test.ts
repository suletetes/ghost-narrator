import { describe, expect, it } from "vitest";
import { clientAddress, inviteAttemptKeys } from "../lib/invite";

function request(ip?: string): Request {
  const req = new Request("http://localhost/api/session/invite", {
    headers: { "x-vercel-forwarded-for": "203.0.113.7, 10.0.0.1" },
  });
  if (ip !== undefined) Object.defineProperty(req, "ip", { value: ip });
  return req;
}

describe("client address trust boundary (audit finding 3)", () => {
  it("reads x-vercel-forwarded-for only when VERCEL is set", () => {
    expect(clientAddress(request(), { VERCEL: "1" })).toBe("203.0.113.7");
    expect(clientAddress(request(), {})).toBe("unknown");
    expect(clientAddress(request(), { VERCEL: "" })).toBe("unknown");
  });

  it("prefers the platform ip off Vercel, even when the header is present", () => {
    expect(clientAddress(request("198.51.100.4"), {})).toBe("198.51.100.4");
    expect(clientAddress(request("198.51.100.4"), { VERCEL: "1" })).toBe("203.0.113.7");
  });

  it("falls back to a single unknown bucket when no trusted value exists", () => {
    expect(clientAddress(request(), {})).toBe("unknown");
    expect(clientAddress(request(""), {})).toBe("unknown");
  });

  it("sanitizes and bounds a claimed address as a counter key", () => {
    const spoof = request("x".repeat(200));
    const address = clientAddress(spoof, {});
    expect(address.length).toBeLessThanOrEqual(64);
    expect(address).not.toMatch(/[^0-9A-Za-z.:-]/);
  });

  it("uses the trusted address for the invite rate key", () => {
    const now = new Date("2026-11-21T12:00:00.000Z");
    const spoofed = inviteAttemptKeys(request(), now, {});
    expect(spoofed[0]?.key).toContain("unknown");
  });
});

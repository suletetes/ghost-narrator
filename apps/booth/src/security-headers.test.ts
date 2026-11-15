import { describe, expect, it } from "vitest";
import {
  contentSecurityPolicy,
  generateNonce,
  securityHeaders,
  staticSecurityHeaders,
} from "./security-headers";

const NONCE = "bm9uY2UtZm9yLXRlc3Rz";

describe("securityHeaders", () => {
  it("sets the baseline headers", () => {
    const keys = securityHeaders(false, NONCE).map((h) => h.key);
    expect(keys).toEqual([
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Strict-Transport-Security",
    ]);
  });

  it("keeps the static headers out of the per-request CSP", () => {
    const keys = staticSecurityHeaders().map((h) => h.key);
    expect(keys).not.toContain("Content-Security-Policy");
    expect(keys).toContain("X-Content-Type-Options");
  });

  it("forbids framing, plugins and foreign form targets", () => {
    const csp = contentSecurityPolicy(false, NONCE);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("default-src 'self'");
  });

  it("allows unsafe-eval only in development", () => {
    expect(contentSecurityPolicy(false, NONCE)).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy(true, NONCE)).toContain("unsafe-eval");
  });

  it("uses the nonce for scripts and never unsafe-inline for scripts", () => {
    const csp = contentSecurityPolicy(false, NONCE);
    const scriptSrc = csp.split("; ").find((d) => d.startsWith("script-src ")) ?? "";
    expect(scriptSrc).toBe(`script-src 'self' 'nonce-${NONCE}'`);
    expect(scriptSrc).not.toContain("unsafe-inline");
  });

  it("lets the video and cue audio play from the S3 links the server signs (REQ-STU-010)", () => {
    const media = contentSecurityPolicy(false, NONCE)
      .split("; ")
      .find((d) => d.startsWith("media-src "));
    expect(media).toBe("media-src 'self' blob: https://*.amazonaws.com");
  });

  it("generates a different nonce for each call", () => {
    const a = generateNonce();
    const b = generateNonce();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });
});

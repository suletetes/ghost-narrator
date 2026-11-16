import { describe, expect, it } from "vitest";
import {
  bucketOrigin,
  contentSecurityPolicy,
  CSP_REPORT_GROUP,
  CSP_REPORT_PATH,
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
      "Reporting-Endpoints",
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

  it("allows inline style attributes only, and style elements with the nonce, outside development", () => {
    const directives = contentSecurityPolicy(false, NONCE).split("; ");
    expect(directives).toContain("style-src 'self' 'unsafe-inline'");
    expect(directives).toContain(`style-src-elem 'self' 'nonce-${NONCE}'`);
    expect(directives).toContain("style-src-attr 'unsafe-inline'");
    expect(contentSecurityPolicy(true, NONCE)).toContain("style-src-elem 'self' 'unsafe-inline'");
  });

  it("keeps the nonce and any hash out of the style-src fallback, so old browsers keep style attributes", () => {
    for (const dev of [false, true]) {
      const fallback =
        contentSecurityPolicy(dev, NONCE)
          .split("; ")
          .find((d) => d.startsWith("style-src ")) ?? "";
      expect(fallback).toContain("'unsafe-inline'");
      // CSP3 6.7.3.2: a nonce or hash in the list turns 'unsafe-inline' off.
      expect(fallback).not.toMatch(/'nonce-|'sha(256|384|512)-/);
    }
  });

  it("reports violations through report-uri and report-to with a matching endpoint", () => {
    const directives = contentSecurityPolicy(false, NONCE).split("; ");
    expect(directives).toContain(`report-uri ${CSP_REPORT_PATH}`);
    expect(directives).toContain(`report-to ${CSP_REPORT_GROUP}`);
    const endpoint = staticSecurityHeaders().find((h) => h.key === "Reporting-Endpoints");
    expect(endpoint?.value).toBe(`${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"`);
  });

  it("uses the nonce for scripts and never unsafe-inline for scripts", () => {
    const csp = contentSecurityPolicy(false, NONCE);
    const scriptSrc = csp.split("; ").find((d) => d.startsWith("script-src ")) ?? "";
    expect(scriptSrc).toBe(`script-src 'self' 'nonce-${NONCE}'`);
    expect(scriptSrc).not.toContain("unsafe-inline");
  });

  it("lets the video and cue audio play from the S3 links the server signs (REQ-STU-010)", () => {
    const origin = "https://media-bucket-1a2b.s3.eu-west-1.amazonaws.com";
    const directives = contentSecurityPolicy(false, NONCE, origin).split("; ");
    expect(directives.find((d) => d.startsWith("media-src "))).toBe(
      `media-src 'self' blob: ${origin}`,
    );
    expect(directives.find((d) => d.startsWith("connect-src "))).toBe(
      `connect-src 'self' ${origin}`,
    );
  });

  it("allows only the media bucket host, never every amazonaws.com host (audit finding 11)", () => {
    expect(contentSecurityPolicy(false, NONCE)).not.toContain("amazonaws.com");
    expect(contentSecurityPolicy(false, NONCE, null)).toContain("connect-src 'self';");
    expect(bucketOrigin({ S3_BUCKET: "media-bucket-1a2b", AWS_REGION: "eu-west-1" })).toBe(
      "https://media-bucket-1a2b.s3.eu-west-1.amazonaws.com",
    );
  });

  it("allows no bucket when S3_BUCKET or AWS_REGION is missing or not a plain name", () => {
    for (const env of [
      {},
      { S3_BUCKET: "media" },
      { AWS_REGION: "us-east-1" },
      { S3_BUCKET: "media; script-src *", AWS_REGION: "us-east-1" },
      { S3_BUCKET: "media", AWS_REGION: "us-east-1 *" },
      { S3_BUCKET: "Media.Bucket", AWS_REGION: "us-east-1" },
    ]) {
      expect(bucketOrigin(env)).toBeNull();
    }
  });

  it("generates a different nonce for each call", () => {
    const a = generateNonce();
    const b = generateNonce();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });
});

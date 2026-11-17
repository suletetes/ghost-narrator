/**
 * Security headers for every Booth response (REQ-SEC-008).
 * The Content-Security-Policy is set per request by `proxy.ts`, with a fresh nonce for scripts.
 * Scripts never run from an inline block without that nonce, so `'unsafe-inline'` is not used for
 * script-src. Style elements need the nonce too. Only style attributes are allowed inline
 * (`style-src-attr`), because Next.js and the studio set them. Development also needs
 * `'unsafe-eval'` and inline style elements for hot reload.
 *
 * Violations are reported to `CSP_REPORT_PATH` through both `report-uri` (older browsers) and
 * `report-to` with the `Reporting-Endpoints` header (browsers that support it ignore report-uri).
 */

/** Same-origin route that receives CSP violation reports (app/api/csp-report/route.ts). */
export const CSP_REPORT_PATH = "/api/csp-report";

/** Name of the Reporting-Endpoints entry the CSP `report-to` directive names. */
export const CSP_REPORT_GROUP = "csp";
export interface HeaderEntry {
  key: string;
  value: string;
}

const BUCKET_NAME = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
const REGION = /^[a-z]{2}(-[a-z]+)+-\d{1,2}$/;

/**
 * The origin of the media bucket, as the presigned URLs the Booth makes use it (virtual-hosted
 * style: `https://<bucket>.s3.<region>.amazonaws.com`). The CSP allows this one host, not every
 * amazonaws.com host (audit finding 11). Null when S3_BUCKET or AWS_REGION is unset or not a
 * plain name, so the CSP allows no bucket at all, which fails visibly instead of widening.
 */
export function bucketOrigin(env: Record<string, string | undefined>): string | null {
  const bucket = env.S3_BUCKET?.trim() ?? "";
  const region = env.AWS_REGION?.trim() ?? "";
  if (!BUCKET_NAME.test(bucket) || !REGION.test(region)) return null;
  return `https://${bucket}.s3.${region}.amazonaws.com`;
}

export function contentSecurityPolicy(
  isDev: boolean,
  nonce: string,
  mediaOrigin: string | null = null,
): string {
  const script = ["'self'", `'nonce-${nonce}'`, ...(isDev ? ["'unsafe-eval'"] : [])].join(" ");
  const media = mediaOrigin === null ? "" : ` ${mediaOrigin}`;
  // Style elements need the nonce or a same-origin file. Style attributes, which React and Next.js
  // set (for example the route announcer), stay allowed through style-src-attr. `next dev` injects
  // style elements for hot reload, so development keeps 'unsafe-inline' for elements too.
  const styleElements = isDev ? "'self' 'unsafe-inline'" : `'self' 'nonce-${nonce}'`;
  // style-src is read only by browsers that do not know style-src-elem and style-src-attr (before
  // Baseline, December 2022). It must not hold the nonce: a nonce in a source list turns
  // 'unsafe-inline' off (CSP3 section 6.7.3.2), which would block every style attribute there.
  return [
    "default-src 'self'",
    `script-src ${script}`,
    "style-src 'self' 'unsafe-inline'",
    `style-src-elem ${styleElements}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${media}`,
    `media-src 'self' blob:${media}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    `report-uri ${CSP_REPORT_PATH}`,
    `report-to ${CSP_REPORT_GROUP}`,
  ].join("; ");
}

/** Headers that do not depend on a request. next.config.ts sets these for every route. */
export function staticSecurityHeaders(): HeaderEntry[] {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "Reporting-Endpoints", value: `${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"` },
  ];
}

/** Full header set for one response. The CSP carries that response's nonce. */
export function securityHeaders(
  isDev: boolean,
  nonce: string,
  mediaOrigin: string | null = null,
): HeaderEntry[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(isDev, nonce, mediaOrigin) },
    ...staticSecurityHeaders(),
  ];
}

/** A base64 nonce with 128 random bits, unique per request. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

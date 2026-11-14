/**
 * Security headers for every Booth response (REQ-SEC-008).
 * The Content-Security-Policy is set per request by `proxy.ts`, with a fresh nonce for scripts.
 * Scripts never run from an inline block without that nonce, so `'unsafe-inline'` is not used for
 * script-src. Styles still allow `'unsafe-inline'`, because Next.js and the studio set inline
 * style attributes. Development also needs `'unsafe-eval'` for hot reload.
 */
export interface HeaderEntry {
  key: string;
  value: string;
}

export function contentSecurityPolicy(isDev: boolean, nonce: string): string {
  const script = ["'self'", `'nonce-${nonce}'`, ...(isDev ? ["'unsafe-eval'"] : [])].join(" ");
  return [
    "default-src 'self'",
    `script-src ${script}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' https://*.amazonaws.com",
    "media-src 'self' blob: https://*.amazonaws.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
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
  ];
}

/** Full header set for one response. The CSP carries that response's nonce. */
export function securityHeaders(isDev: boolean, nonce: string): HeaderEntry[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(isDev, nonce) },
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

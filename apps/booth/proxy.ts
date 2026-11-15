import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { contentSecurityPolicy, generateNonce, securityHeaders } from "./src/security-headers";

/**
 * Sets a fresh CSP nonce on every page and API response (REQ-SEC-008). The nonce goes into the
 * request headers so Next.js can stamp it on its own inline scripts, and into the response CSP.
 */
export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const isDev = process.env.NODE_ENV !== "production";
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", contentSecurityPolicy(isDev, nonce));
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const header of securityHeaders(isDev, nonce)) {
    response.headers.set(header.key, header.value);
  }
  return response;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico).*)" }],
};

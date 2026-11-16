import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  bucketOrigin,
  contentSecurityPolicy,
  generateNonce,
  securityHeaders,
} from "./src/security-headers";

/**
 * Sets a fresh CSP nonce on every page and API response (REQ-SEC-008). The nonce goes into the
 * request headers so Next.js can stamp it on its own inline scripts, and into the response CSP.
 */
export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  // Only `next dev` relaxes the CSP. A test or any other value gets the production policy.
  const isDev = process.env.NODE_ENV === "development";
  const media = bucketOrigin(process.env);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", contentSecurityPolicy(isDev, nonce, media));
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const header of securityHeaders(isDev, nonce, media)) {
    response.headers.set(header.key, header.value);
  }
  return response;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico).*)" }],
};

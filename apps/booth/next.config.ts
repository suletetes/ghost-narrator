import type { NextConfig } from "next";
import { FLAT_ROUTE_REDIRECTS } from "./src/flat-routes";
import { staticSecurityHeaders } from "./src/security-headers";
import { assertE2eStartupAllowed } from "./lib/e2e";

// A deployed build must never carry the Playwright switch. This throws at build and start time
// when BOOTH_E2E is set together with a production-only signal.
assertE2eStartupAllowed();

const nextConfig: NextConfig = {
  // core ships TypeScript source (main is src/index.ts), so Next compiles it.
  transpilePackages: ["@ghost-narrator/core", "@ghost-narrator/worker"],
  poweredByHeader: false,
  async headers() {
    // The Content-Security-Policy is set per request in proxy.ts, with a nonce.
    return [{ source: "/:path*", headers: staticSecurityHeaders() }];
  },
  // Flat prototype routes moved under /app (D-016). Permanent redirects send 308.
  async redirects() {
    return FLAT_ROUTE_REDIRECTS;
  },
};

export default nextConfig;

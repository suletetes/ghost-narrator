import type { NextConfig } from "next";
import { FLAT_ROUTE_REDIRECTS } from "./src/flat-routes";
import { staticSecurityHeaders } from "./src/security-headers";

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

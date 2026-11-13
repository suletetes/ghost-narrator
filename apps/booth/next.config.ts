import type { NextConfig } from "next";
import { staticSecurityHeaders } from "./src/security-headers";

const nextConfig: NextConfig = {
  // core ships TypeScript source (main is src/index.ts), so Next compiles it.
  transpilePackages: ["@ghost-narrator/core", "@ghost-narrator/worker"],
  poweredByHeader: false,
  async headers() {
    // The Content-Security-Policy is set per request in proxy.ts, with a nonce.
    return [{ source: "/:path*", headers: staticSecurityHeaders() }];
  },
};

export default nextConfig;

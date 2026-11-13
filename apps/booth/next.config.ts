import type { NextConfig } from "next";
import { securityHeaders } from "./src/security-headers";

const nextConfig: NextConfig = {
  // core ships TypeScript source (main is src/index.ts), so Next compiles it.
  transpilePackages: ["@ghost-narrator/core", "@ghost-narrator/worker"],
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(process.env.NODE_ENV !== "production") }];
  },
};

export default nextConfig;

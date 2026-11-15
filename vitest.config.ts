import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./scripts/vitest-setup.ts"],
    // Property tests run the exact scheduler 10000 times on a busy machine. The default 5 s is too tight.
    testTimeout: 30_000,
    include: [
      "scripts/**/*.test.ts",
      "core/**/*.test.ts",
      "apps/*/src/**/*.test.ts",
      "worker/**/*.test.ts",
      "apps/*/test/**/*.test.{ts,tsx}",
      "apps/*/lib/**/*.test.{ts,tsx}",
      "apps/*/components/**/*.test.{ts,tsx}",
      "mcp/*/src/**/*.test.ts",
      "mcp/*/test/**/*.test.ts",
      "infra/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/dist/**", "**/cdk.out/**"],
  },
});

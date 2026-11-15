import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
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

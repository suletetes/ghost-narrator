import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "scripts/**/*.test.ts",
      "core/**/*.test.ts",
      "apps/*/src/**/*.test.ts",
      "worker/**/*.test.ts",
      "mcp/*/src/**/*.test.ts",
      "infra/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/dist/**", "**/cdk.out/**"],
  },
});

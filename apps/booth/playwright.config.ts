import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests for the Booth. They run against a production build served on port 3100.
 * Run with: cd apps/booth && npx playwright test (after npm --workspace @ghost-narrator/booth run build).
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: 0,
  reporter: [
    ["list"],
    ["json", { outputFile: "../../evidence/a11y/playwright-results.json" }],
    ["html", { outputFolder: "../../evidence/booth-e2e/html", open: "never" }],
  ],
  use: {
    baseURL: "http://localhost:3100",
    trace: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npx next start -p 3100",
    url: "http://localhost:3100/",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // The CSP allows only the media bucket host (src/security-headers.ts bucketOrigin). These test
    // values make it the host of the mocked upload link in e2e/journeys.spec.ts. No AWS call is made.
    env: { S3_BUCKET: "upload-bucket", AWS_REGION: "us-east-1" },
  },
});

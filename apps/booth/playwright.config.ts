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
  },
});

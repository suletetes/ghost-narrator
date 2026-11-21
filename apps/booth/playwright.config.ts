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
  // Three engines: WebKit is the engine closest to Safari. They catch engine differences in current
  // versions only. Old browsers are covered by the CSP reports (app/api/csp-report/route.ts).
  // The fourth project is a Pixel 5 touch device so the whole suite also runs on mobile. Its name
  // is "mobile"; the seed ids for it are keyed on that name in lib/e2e.ts. The browserName fixture
  // stays "chromium" because Pixel 5 uses the Chromium engine.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  webServer: {
    command: "npx next start -p 3100",
    url: "http://localhost:3100/",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // BOOTH_E2E turns on the in-memory store and the fake worker behind the real route code. The
    // next.config.ts startup guard allows it because none of the production signals are set here.
    // S3_BUCKET and AWS_REGION give the CSP its one media host, which is the host of the local
    // upload links. POLLY_VOICE_IDS lets the settings form offer a voice the seeded projects use.
    env: {
      BOOTH_E2E: "1",
      // Declares this server as the local Playwright fixture so the production-startup guard can
      // tolerate S3_BUCKET/AWS_REGION here while still refusing them in a real deployment.
      BOOTH_PLAYWRIGHT: "1",
      S3_BUCKET: "upload-bucket",
      AWS_REGION: "us-east-1",
      POLLY_VOICE_IDS: "Joanna,Matthew",
    },
  },
});

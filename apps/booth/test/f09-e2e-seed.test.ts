import { describe, expect, it } from "vitest";
import {
  assertE2eStartupAllowed,
  E2E_BROWSERS,
  E2E_PROJECT_IDS,
  isE2eBrowser,
  PRODUCTION_SIGNALS,
} from "../lib/e2e";
import { seedE2E } from "../lib/mock";
import { MemoryRepository } from "../lib/repository/memory";

/** The exact environment the Playwright web server sets for every project, including mobile. */
const WEB_SERVER_ENV: NodeJS.ProcessEnv = {
  BOOTH_E2E: "1",
  BOOTH_PLAYWRIGHT: "1",
  NODE_ENV: "production",
  S3_BUCKET: "upload-bucket",
  AWS_REGION: "us-east-1",
  POLLY_VOICE_IDS: "Joanna,Matthew",
};

describe("F09 mobile seed keys", () => {
  it("registers the mobile project alongside the three desktop engines", () => {
    expect(E2E_BROWSERS).toEqual(["chromium", "firefox", "webkit", "mobile"]);
    expect(isE2eBrowser("mobile")).toBe(true);
    expect(isE2eBrowser("chromium")).toBe(true);
    expect(isE2eBrowser("safari")).toBe(false);
  });

  it("gives review and keyboard a mobile id that is unique across every engine", () => {
    const ids = [
      ...E2E_BROWSERS.map((browser) => E2E_PROJECT_IDS.review[browser]),
      ...E2E_BROWSERS.map((browser) => E2E_PROJECT_IDS.keyboard[browser]),
      E2E_PROJECT_IDS.schedule,
      E2E_PROJECT_IDS.export,
    ];
    expect(new Set(ids).size).toBe(ids.length);
    expect(E2E_PROJECT_IDS.review.mobile).toBe("b1000000000000000000000000000031");
    expect(E2E_PROJECT_IDS.keyboard.mobile).toBe("b1000000000000000000000000000032");
  });

  it("seeds a mobile review and keyboard project so the touch run has its own state", async () => {
    const repo = new MemoryRepository();
    await seedE2E(repo, new Date("2026-11-16T00:00:00Z"));
    expect((await repo.listCues(E2E_PROJECT_IDS.review.mobile))[0]?.status).toBe("draft");
    expect((await repo.listCues(E2E_PROJECT_IDS.keyboard.mobile))[0]?.status).toBe("draft");
  });
});

describe("F09 mobile startup guard", () => {
  it("allows the Playwright web server environment that the mobile project reuses", () => {
    expect(() => assertE2eStartupAllowed(WEB_SERVER_ENV)).not.toThrow();
  });

  it("still refuses the switch when a production signal is present", () => {
    for (const name of PRODUCTION_SIGNALS) {
      // S3_BUCKET/AWS_REGION are excused by the local marker, so drop it to prove they are signals.
      const unmarked: Record<string, string | undefined> = {
        ...WEB_SERVER_ENV,
        [name]: "set",
      };
      delete unmarked.BOOTH_PLAYWRIGHT;
      // Leave only the signal under test, so the error names it.
      if (name !== "S3_BUCKET") delete unmarked.S3_BUCKET;
      if (name !== "AWS_REGION") delete unmarked.AWS_REGION;
      expect(() => assertE2eStartupAllowed(unmarked)).toThrow(new RegExp(name));
    }
  });
});

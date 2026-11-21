import { describe, expect, it } from "vitest";
import {
  assertE2eStartupAllowed,
  e2eEnabled,
  PLAYWRIGHT_MARKER_ENV,
  PLAYWRIGHT_TOLERATED_SIGNALS,
  PRODUCTION_SIGNALS,
  productionSignal,
} from "../lib/e2e";
import { mockEnabled } from "../lib/mock";

const LOCAL_PLAYWRIGHT: NodeJS.ProcessEnv = {
  BOOTH_E2E: "1",
  [PLAYWRIGHT_MARKER_ENV]: "1",
  NODE_ENV: "production",
  S3_BUCKET: "upload-bucket",
  AWS_REGION: "us-east-1",
  POLLY_VOICE_IDS: "Joanna,Matthew",
};

describe("S3-only production config (audit finding 6)", () => {
  it("counts S3_BUCKET and AWS_REGION as production signals", () => {
    expect(PRODUCTION_SIGNALS).toContain("S3_BUCKET");
    expect(PRODUCTION_SIGNALS).toContain("AWS_REGION");
    expect(PLAYWRIGHT_TOLERATED_SIGNALS).toEqual(["S3_BUCKET", "AWS_REGION"]);
  });

  it("refuses a deployed build that carries the switch with only S3 config", () => {
    const deployed: Record<string, string | undefined> = { ...LOCAL_PLAYWRIGHT };
    delete deployed[PLAYWRIGHT_MARKER_ENV];
    expect(productionSignal(deployed)).toBe("S3_BUCKET");
    expect(e2eEnabled(deployed)).toBe(false);
    expect(mockEnabled(deployed as NodeJS.ProcessEnv)).toBe(false);
    expect(() => assertE2eStartupAllowed(deployed)).toThrow(/S3_BUCKET/);
  });

  it("lets the local Playwright server use S3 config when it sets the dedicated marker", () => {
    expect(productionSignal(LOCAL_PLAYWRIGHT)).toBeNull();
    expect(e2eEnabled(LOCAL_PLAYWRIGHT)).toBe(true);
    expect(mockEnabled(LOCAL_PLAYWRIGHT)).toBe(true);
    expect(() => assertE2eStartupAllowed(LOCAL_PLAYWRIGHT)).not.toThrow();
  });

  it("never excuses a hard production signal, even with the marker", () => {
    for (const name of PRODUCTION_SIGNALS) {
      if ((PLAYWRIGHT_TOLERATED_SIGNALS as readonly string[]).includes(name)) continue;
      const env = { ...LOCAL_PLAYWRIGHT, [name]: "set" };
      expect(productionSignal(env)).toBe(name);
      expect(() => assertE2eStartupAllowed(env)).toThrow(new RegExp(name));
    }
  });

  it("leaves a build without the switch alone", () => {
    expect(() =>
      assertE2eStartupAllowed({ VERCEL: "1", DDB_TABLE: "t", S3_BUCKET: "b" }),
    ).not.toThrow();
  });
});

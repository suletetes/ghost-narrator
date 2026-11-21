import { describe, expect, it } from "vitest";
import { assertE2eStartupAllowed, e2eEnabled, PRODUCTION_SIGNALS } from "../lib/e2e";
import { E2E_PROJECT_IDS } from "../lib/e2e";
import { mockEnabled, seedE2E } from "../lib/mock";
import { e2eStorage } from "../lib/storage";
import { e2eWorker, workerFromEnv } from "../lib/worker";
import { launcherFromEnv } from "../lib/analysis";
import { MemoryRepository } from "../lib/repository/memory";
import { getRepository } from "../lib/repository";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";

const LOCAL_TEST_ENV: NodeJS.ProcessEnv = {
  BOOTH_E2E: "1",
  BOOTH_PLAYWRIGHT: "1",
  NODE_ENV: "production",
  S3_BUCKET: "upload-bucket",
  AWS_REGION: "us-east-1",
  POLLY_VOICE_IDS: "Joanna,Matthew",
};

describe("BOOTH_E2E switch", () => {
  it("is on only for the exact value 1", () => {
    expect(e2eEnabled({ BOOTH_E2E: "1" })).toBe(true);
    expect(e2eEnabled({ BOOTH_E2E: "true" })).toBe(false);
    expect(e2eEnabled({})).toBe(false);
  });

  it("ignores the switch at call time when a production signal is present (BUG-009)", () => {
    for (const name of PRODUCTION_SIGNALS) {
      expect(e2eEnabled({ BOOTH_E2E: "1", [name]: "set" })).toBe(false);
      expect(mockEnabled({ NODE_ENV: "test", BOOTH_E2E: "1", [name]: "set" })).toBe(false);
    }
  });

  it("lets a local production build start with the test environment", () => {
    expect(() => assertE2eStartupAllowed(LOCAL_TEST_ENV)).not.toThrow();
  });

  it("refuses to start when the switch reaches any production signal", () => {
    for (const name of PRODUCTION_SIGNALS) {
      // Without the dedicated local marker every production signal is a deploy signal (audit finding 6).
      expect(() => assertE2eStartupAllowed({ BOOTH_E2E: "1", [name]: "set" })).toThrow(
        new RegExp(name),
      );
    }
  });

  it("treats S3_BUCKET and AWS_REGION as deploy signals unless the Playwright marker vouches for them", () => {
    expect(PRODUCTION_SIGNALS).toContain("S3_BUCKET");
    expect(PRODUCTION_SIGNALS).toContain("AWS_REGION");
    expect(() =>
      assertE2eStartupAllowed({ BOOTH_E2E: "1", S3_BUCKET: "b", AWS_REGION: "r" }),
    ).toThrow(/S3_BUCKET/);
    expect(() =>
      assertE2eStartupAllowed({
        BOOTH_E2E: "1",
        BOOTH_PLAYWRIGHT: "1",
        S3_BUCKET: "b",
        AWS_REGION: "r",
      }),
    ).not.toThrow();
  });

  it("leaves a build without the switch alone", () => {
    expect(() => assertE2eStartupAllowed({ VERCEL: "1", DDB_TABLE: "t" })).not.toThrow();
  });
});

describe("e2e forces the mock session behaviour", () => {
  it("turns mockEnabled on in a local production build", () => {
    expect(mockEnabled(LOCAL_TEST_ENV)).toBe(true);
  });

  it("does not change the BOOTH_MOCK=0 rule without the switch", () => {
    expect(mockEnabled({ BOOTH_MOCK: "0", NODE_ENV: "development" })).toBe(false);
    expect(mockEnabled({ BOOTH_MOCK: "0", BOOTH_E2E: "1", NODE_ENV: "development" })).toBe(true);
  });

  it("seeds a draft or approved cue per journey and per browser", async () => {
    const repo = new MemoryRepository();
    await seedE2E(repo, new Date("2026-11-16T00:00:00Z"));
    expect((await repo.listCues(E2E_PROJECT_IDS.review.chromium))[0]?.status).toBe("draft");
    expect((await repo.listCues(E2E_PROJECT_IDS.keyboard.webkit))[0]?.status).toBe("draft");
    expect((await repo.listCues(E2E_PROJECT_IDS.export))[0]?.status).toBe("approved");
    for (const id of [E2E_PROJECT_IDS.schedule, E2E_PROJECT_IDS.export]) {
      const stages = await repo.getStages(id);
      expect(stages).toHaveLength(8);
    }
  });
});

describe("in-memory upload store", () => {
  it("signs local links on the allowed bucket host and tracks objects", async () => {
    const storage = e2eStorage(LOCAL_TEST_ENV);
    const url = await storage.presignUpload({
      key: "projects/p/source",
      contentType: "video/mp4",
      sizeBytes: 11,
      expiresInSeconds: 300,
    });
    expect(url).toBe("https://upload-bucket.s3.us-east-1.amazonaws.com/projects/p/source");
    expect(await storage.exists("projects/p/source")).toBe(true);
    expect(await storage.exists("projects/other/source")).toBe(false);

    await storage.putText("projects/p/exports/export.vtt", "WEBVTT", "text/vtt");
    expect(await storage.presignDownload("projects/p/exports/export.vtt", 300)).toBe(
      "https://upload-bucket.s3.us-east-1.amazonaws.com/projects/p/exports/export.vtt",
    );

    await storage.deletePrefix("projects/p/");
    expect(await storage.exists("projects/p/source")).toBe(false);
  });
});

describe("fake worker", () => {
  it("returns the measure reply the Booth validates", async () => {
    const reply = await e2eWorker().call({
      kind: "measure",
      projectId: "p",
      cueId: "c1",
      text: "A door opens.",
      voiceId: "Joanna",
      rate: 1,
    });
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    const value = reply.value as { measuredHash: string; key: string; durationMs: number };
    expect(value.measuredHash).toBe(hashMeasurement("A door opens.", "Joanna", 1));
    expect(value.key).toBe(`audio/p/c1/${value.measuredHash}.mp3`);
    expect(value.durationMs).toBeGreaterThan(0);
  });

  it("is chosen by workerFromEnv only in e2e mode", async () => {
    expect(workerFromEnv(LOCAL_TEST_ENV)).not.toBeNull();
    expect(workerFromEnv({})).toBeNull();
    const mix = await workerFromEnv(LOCAL_TEST_ENV)?.call({ kind: "mix", projectId: "p" });
    expect(mix?.ok).toBe(true);
  });

  it("makes /api/analyze report a configured launcher with canned stages", async () => {
    const launcher = launcherFromEnv(LOCAL_TEST_ENV);
    expect(launcher.configured).toBe(true);
    expect(launcherFromEnv({ NODE_ENV: "production" }).configured).toBe(false);
    const started = await launcherFromEnv(LOCAL_TEST_ENV).start({
      projectId: "e2e-launcher-test",
      attempt: "a",
    });
    expect(started.ok).toBe(true);
    const stages = await getRepository().getStages("e2e-launcher-test");
    expect(stages).toHaveLength(8);
  });
});

import { describe, expect, it } from "vitest";
import { MemoryRepository } from "../lib/repository/memory";
import { MOCK_PROJECT_IDS, isLocalRequest, mockEnabled, seedMock } from "../lib/mock";

describe("mock mode", () => {
  it("is on by default in development and off with BOOTH_MOCK=0", () => {
    expect(mockEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(mockEnabled({ BOOTH_MOCK: "0", NODE_ENV: "development" })).toBe(false);
  });

  it("is off in tests unless BOOTH_MOCK is 1", () => {
    expect(mockEnabled({ NODE_ENV: "test" })).toBe(false);
    expect(mockEnabled({ BOOTH_MOCK: "1", NODE_ENV: "test" })).toBe(true);
  });

  it("never turns on in production, even when the variable is set", () => {
    expect(mockEnabled({ BOOTH_MOCK: "1", NODE_ENV: "production" })).toBe(false);
  });

  it("seeds a project in every state and labels each one as mock", async () => {
    const repo = new MemoryRepository();
    await seedMock(repo, new Date("2026-11-16T00:00:00Z"));
    const projects = await repo.listProjects();
    expect(projects).toHaveLength(Object.keys(MOCK_PROJECT_IDS).length);
    expect(new Set(projects.map((p) => p.state))).toEqual(
      new Set(["in-review", "created", "exported"]),
    );
    for (const p of projects) expect(p.title.startsWith("Mock:")).toBe(true);
  });

  it("gives the review project cues in every status", async () => {
    const repo = new MemoryRepository();
    await seedMock(repo, new Date("2026-11-16T00:00:00Z"));
    const cues = await repo.listCues(MOCK_PROJECT_IDS.review);
    expect(new Set(cues.map((c) => c.status))).toEqual(
      new Set(["approved", "draft", "rejected", "extended"]),
    );
  });
});

describe("mock gate (audit finding 11)", () => {
  it.each([
    [{ NODE_ENV: "development" }, true],
    [{ NODE_ENV: "development", BOOTH_MOCK: "0" }, false],
    [{ NODE_ENV: "development", DDB_TABLE: "t" }, false],
    [{ NODE_ENV: "development", S3_BUCKET: "b" }, false],
    [{ NODE_ENV: "development", INVITE_CODE: "c" }, false],
    [{ NODE_ENV: "development", WORKER_FUNCTION_NAME: "w" }, false],
    [{ NODE_ENV: "development", VERCEL: "1" }, false],
    [{ NODE_ENV: "development", AWS_LAMBDA_FUNCTION_NAME: "f" }, false],
    [{ BOOTH_MOCK: "1" }, false],
    [{ NODE_ENV: "production", BOOTH_MOCK: "1" }, false],
    [{ NODE_ENV: "test", BOOTH_MOCK: "1" }, true],
  ])("for %o is %s", (env, expected) => {
    expect(mockEnabled(env as NodeJS.ProcessEnv)).toBe(expected);
  });

  it("treats only this machine as local", () => {
    expect(isLocalRequest(new Request("http://localhost:3000/app"))).toBe(true);
    expect(isLocalRequest(new Request("http://127.0.0.1:3000/app"))).toBe(true);
    expect(isLocalRequest(new Request("http://192.168.1.20:3000/app"))).toBe(false);
    expect(isLocalRequest(new Request("https://example.app.github.dev/app"))).toBe(false);
  });

  it("is forced on by BOOTH_E2E even in a production build with real-config signals", () => {
    expect(
      mockEnabled({
        BOOTH_E2E: "1",
        BOOTH_PLAYWRIGHT: "1",
        BOOTH_MOCK: "0",
        NODE_ENV: "production",
        S3_BUCKET: "b",
        AWS_REGION: "us-east-1",
      }),
    ).toBe(true);
    // Without the marker the same variables are real config and the mock stays off (audit finding 6).
    expect(
      mockEnabled({
        BOOTH_E2E: "1",
        BOOTH_MOCK: "0",
        NODE_ENV: "production",
        S3_BUCKET: "b",
        AWS_REGION: "us-east-1",
      }),
    ).toBe(false);
    expect(mockEnabled({ BOOTH_E2E: "0", NODE_ENV: "development" })).toBe(true);
  });
});

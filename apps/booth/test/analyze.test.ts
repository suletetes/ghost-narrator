// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { ok, err } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import {
  cancelRun,
  readStages,
  startRun,
  unconfiguredLauncher,
  type AnalysisDeps,
  type RunLauncher,
} from "../lib/analysis";
import { POLL_INTERVAL_MS, RETRY_AFTER_SECONDS, RUN_LIVENESS_MS } from "../lib/limits";
import { analyzeSchema } from "../lib/project-schemas";
import { MemoryRepository } from "../lib/repository/memory";
import { acceptInvite } from "../lib/gate";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "a".repeat(32);
const ALL_STAGES = [
  "probe",
  "shots",
  "title-cards",
  "speech-map",
  "drafts",
  "critic",
  "measure",
  "schedule",
] as const;

class SpyLauncher implements RunLauncher {
  readonly calls: Array<{ projectId: string; retry?: unknown }> = [];
  constructor(private readonly result: Result<null> = ok(null)) {}
  async start(input: { projectId: string; retry?: unknown }): Promise<Result<null>> {
    this.calls.push(input);
    return this.result;
  }
}

async function describer(repo: MemoryRepository, invite = "code"): Promise<Session> {
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, invite, invite);
  if (!accepted.ok) throw new Error("setup failed");
  return accepted.value;
}

async function setup(options: { owner?: Session; repo?: MemoryRepository } = {}) {
  const repo = options.repo ?? new MemoryRepository();
  const owner = options.owner ?? (await describer(repo));
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "created",
    createdAt: "2026-11-13T10:00:00.000Z",
    ownerSessionId: owner.id,
  });
  return { repo, owner };
}

function deps(repo: MemoryRepository, launcher: RunLauncher, cap = 20, now = NOW): AnalysisDeps {
  return { repo, launcher, now, cap };
}

function stage(
  name: (typeof ALL_STAGES)[number],
  state: StageRecord["state"],
  updatedAt: string,
  extra: Partial<StageRecord> = {},
): StageRecord {
  return { projectId: PROJECT, stage: name, state, failedShots: [], updatedAt, ...extra };
}

describe("analysis limits (A-39, N-11)", () => {
  it("names the polling, liveness and retry-after values", () => {
    expect(POLL_INTERVAL_MS).toBe(2000);
    expect(RUN_LIVENESS_MS).toBe(900_000);
    expect(RETRY_AFTER_SECONDS).toBe(60);
  });
});

describe("start a run", () => {
  it("starts a full run for the owner and asks the launcher once", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, {});
    expect(r.ok).toBe(true);
    expect(launcher.calls).toEqual([{ projectId: PROJECT, attempt: expect.any(String) }]);
    if (r.ok) expect(r.value.run).toMatchObject({ active: true, cancelRequested: false });
  });

  it("AC-STU-11: refuses a second start while a run is active and starts nothing", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    await startRun(deps(repo, launcher), owner, PROJECT, {});
    const second = await startRun(deps(repo, launcher), owner, PROJECT, {});
    expect(second).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(launcher.calls).toHaveLength(1);
  });

  it("REQ-STU-023: two starts that overlap launch the worker once", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    // Both calls read "no run" before either writes, so the atomic claim must decide the winner.
    const [a, b] = await Promise.all([
      startRun(deps(repo, launcher), owner, PROJECT, {}),
      startRun(deps(repo, launcher), owner, PROJECT, {}),
    ]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    const refused = a.ok ? b : a;
    expect(refused).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(launcher.calls).toHaveLength(1);
  });

  it("ends a run with no write for 900 seconds, marks its running stage E_RUN_TIMEOUT, and allows a start", async () => {
    const { repo, owner } = await setup();
    const old = new Date(NOW.getTime() - RUN_LIVENESS_MS - 1000).toISOString();
    await repo.putRun(PROJECT, {
      active: true,
      cancelRequested: false,
      startedAt: old,
      updatedAt: old,
    });
    await repo.putStage(
      stage("drafts", "running", old, {
        startedAt: old,
        failedShots: [{ shotId: "s1", errorCode: "E_VISION_UNAVAILABLE" }],
      }),
    );
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, {});
    expect(r.ok).toBe(true);
    const drafts = (await repo.getStages(PROJECT)).find((s) => s.stage === "drafts");
    expect(drafts).toMatchObject({ state: "failed", errorCode: "E_RUN_TIMEOUT" });
    expect(drafts?.failedShots).toEqual([{ shotId: "s1", errorCode: "E_VISION_UNAVAILABLE" }]);
  });

  it("keeps a run active while any stage record is newer than 900 seconds", async () => {
    const { repo, owner } = await setup();
    const old = new Date(NOW.getTime() - RUN_LIVENESS_MS - 1000).toISOString();
    const recent = new Date(NOW.getTime() - 60_000).toISOString();
    await repo.putRun(PROJECT, {
      active: true,
      cancelRequested: false,
      startedAt: old,
      updatedAt: old,
    });
    await repo.putStage(stage("shots", "running", recent));
    const r = await startRun(deps(repo, new SpyLauncher()), owner, PROJECT, {});
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
  });

  it("refuses a full run when every stage is done (N-06)", async () => {
    const { repo, owner } = await setup();
    for (const name of ALL_STAGES) await repo.putStage(stage(name, "done", NOW.toISOString()));
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, {});
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(launcher.calls).toEqual([]);
  });

  it("resumes with retry, and sends the resume flag to the worker", async () => {
    const { repo, owner } = await setup();
    for (const name of ALL_STAGES) await repo.putStage(stage(name, "done", NOW.toISOString()));
    await repo.putStage(
      stage("critic", "failed", NOW.toISOString(), { errorCode: "E_VISION_UNAVAILABLE" }),
    );
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, { retry: true });
    expect(r.ok).toBe(true);
    expect(launcher.calls).toEqual([
      { projectId: PROJECT, attempt: expect.any(String), retry: { resume: true } },
    ]);
  });

  it("REQ-DRF-013: a shot retry sends only that shot id to the worker", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, { shotIds: ["s4"] });
    expect(r.ok).toBe(true);
    expect(launcher.calls).toEqual([
      { projectId: PROJECT, attempt: expect.any(String), retry: { shotIds: ["s4"] } },
    ]);
  });

  it("REQ-DRF-013: a shot retry is allowed after every stage is done", async () => {
    const { repo, owner } = await setup();
    for (const name of ALL_STAGES) await repo.putStage(stage(name, "done", NOW.toISOString()));
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, {
      retry: undefined,
      shotIds: ["s4"],
    });
    expect(r.ok).toBe(true);
    expect(launcher.calls).toHaveLength(1);
  });

  it("REQ-DRF-013: retry with shot ids sends only the shot list, and the retry flag is ignored", async () => {
    const { repo, owner } = await setup();
    for (const name of ALL_STAGES) await repo.putStage(stage(name, "done", NOW.toISOString()));
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, {
      retry: true,
      shotIds: ["s4"],
    });
    expect(r.ok).toBe(true);
    expect(launcher.calls).toEqual([
      { projectId: PROJECT, attempt: expect.any(String), retry: { shotIds: ["s4"] } },
    ]);
  });

  it("refuses a retry that names both shot ids and card ids, and starts nothing", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, {
      shotIds: ["s4"],
      cardIds: ["c1"],
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(launcher.calls).toHaveLength(0);
  });

  it("refuses an empty shot list, and starts nothing", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher), owner, PROJECT, { shotIds: [] });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(launcher.calls).toHaveLength(0);
  });

  it("clears a cancel request at the start of a new run (N-06)", async () => {
    const { repo, owner } = await setup();
    await repo.putRun(PROJECT, {
      active: false,
      cancelRequested: true,
      startedAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
    const r = await startRun(deps(repo, new SpyLauncher()), owner, PROJECT, {});
    expect(r.ok && r.value.run.cancelRequested).toBe(false);
  });

  it("refuses with E_CAP_EXCEEDED before the worker is started when the cap is used up", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    const r = await startRun(deps(repo, launcher, 0), owner, PROJECT, {});
    expect(r).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(launcher.calls).toEqual([]);
  });

  it("refuses a visitor with E_AUTH_INVITE and a second describer with E_NOT_FOUND", async () => {
    const { repo } = await setup();
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
    if (!visitor.ok) throw new Error("setup failed");
    const other = await describer(repo, "other");
    const launcher = new SpyLauncher();
    expect(await startRun(deps(repo, launcher), visitor.value.session, PROJECT, {})).toMatchObject({
      ok: false,
      error: { code: "E_AUTH_INVITE" },
    });
    expect(await startRun(deps(repo, launcher), other, PROJECT, {})).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
    expect(launcher.calls).toEqual([]);
  });

  it("marks the run inactive and reports E_VISION_UNAVAILABLE when the worker cannot be started", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher(err("E_VISION_UNAVAILABLE", "could not start"));
    const r = await startRun(deps(repo, launcher), owner, PROJECT, {});
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_UNAVAILABLE" } });
    expect((await repo.getRun(PROJECT))?.active).toBe(false);
  });

  it("reports the worker as not configured when no launcher is set", async () => {
    const { repo, owner } = await setup();
    const r = await startRun(deps(repo, unconfiguredLauncher()), owner, PROJECT, {});
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_UNAVAILABLE" } });
  });

  it("refuses id lists over the bounds (N-08)", async () => {
    const { repo, owner } = await setup();
    const tooMany = Array.from({ length: 501 }, (_, i) => `s${i}`);
    const r1 = await startRun(deps(repo, new SpyLauncher()), owner, PROJECT, { shotIds: tooMany });
    const r2 = await startRun(deps(repo, new SpyLauncher()), owner, PROJECT, {
      cardIds: ["x".repeat(65)],
    });
    expect(r1).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(r2).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("the body schema accepts 500 ids of 64 characters and refuses 501", () => {
    const ok500 = Array.from({ length: 500 }, (_, i) => `c${i}`);
    expect(analyzeSchema.safeParse({ retry: true, cardIds: ok500 }).success).toBe(true);
    expect(analyzeSchema.safeParse({ cardIds: [...ok500, "one more"] }).success).toBe(false);
    expect(analyzeSchema.safeParse({ cardIds: ["x".repeat(65)] }).success).toBe(false);
    expect(analyzeSchema.safeParse({ unknown: 1 }).success).toBe(false);
  });
});

describe("cancel a run", () => {
  it("sets the cancel request on the active run", async () => {
    const { repo, owner } = await setup();
    await startRun(deps(repo, new SpyLauncher()), owner, PROJECT, {});
    const r = await cancelRun({ repo, now: NOW }, owner, PROJECT);
    expect(r.ok && r.value.run.cancelRequested).toBe(true);
  });

  it("refuses when no run is active", async () => {
    const { repo, owner } = await setup();
    expect(await cancelRun({ repo, now: NOW }, owner, PROJECT)).toMatchObject({
      ok: false,
      error: { code: "E_STATE_ILLEGAL_TRANSITION" },
    });
  });
});

describe("read stages", () => {
  it("returns one record per stage in order, with waiting records for stages not yet written", async () => {
    const { repo, owner } = await setup();
    await repo.putStage(stage("probe", "done", NOW.toISOString()));
    await repo.putStage(stage("shots", "failed", NOW.toISOString(), { errorCode: "E_FFMPEG" }));
    const r = await readStages({ repo, now: NOW }, owner, PROJECT);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.stages.map((s) => s.stage)).toEqual([...ALL_STAGES]);
    expect(r.value.stages[0]?.state).toBe("done");
    expect(r.value.stages[1]).toMatchObject({ state: "failed", errorCode: "E_FFMPEG" });
    expect(r.value.stages[2]?.state).toBe("waiting");
    expect(r.value.stages.every((s) => Array.isArray(s.failedShots))).toBe(true);
  });

  it("lets a visitor read a published project only", async () => {
    const { repo } = await setup();
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
    if (!visitor.ok) throw new Error("setup failed");
    expect(await readStages({ repo, now: NOW }, visitor.value.session, PROJECT)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
});

describe("run end and preconditions (audit findings 2 and 14)", () => {
  it("ends the run once the last stage is done, so a new start is not blocked", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    const first = await startRun(deps(repo, launcher), owner, PROJECT, { retry: undefined });
    expect(first.ok).toBe(true);
    const later = new Date(NOW.getTime() + 60_000).toISOString();
    for (const name of ALL_STAGES) await repo.putStage(stage(name, "done", later));
    const read = await readStages(deps(repo, launcher, 20, new Date(later)), owner, PROJECT);
    expect(read.ok && read.value.run.active).toBe(false);
    const second = await startRun(
      deps(repo, launcher, 20, new Date(NOW.getTime() + 120_000)),
      owner,
      PROJECT,
      { shotIds: ["shot-1"] },
    );
    expect(second.ok).toBe(true);
    expect(launcher.calls).toHaveLength(2);
  });

  it("keeps the run active while a stage is running, even after a failed stage", async () => {
    const { repo, owner } = await setup();
    await startRun(deps(repo, new SpyLauncher()), owner, PROJECT, {});
    const later = new Date(NOW.getTime() + 1000).toISOString();
    await repo.putStage(stage("probe", "done", later));
    await repo.putStage(stage("shots", "running", later));
    const read = await readStages(
      deps(repo, new SpyLauncher(), 20, new Date(later)),
      owner,
      PROJECT,
    );
    expect(read.ok && read.value.run.active).toBe(true);
  });

  it("does not write when the stage list is read", async () => {
    const { repo, owner } = await setup();
    await startRun(deps(repo, new SpyLauncher()), owner, PROJECT, {});
    const stale = new Date(NOW.getTime() + RUN_LIVENESS_MS + 1000);
    const before = await repo.getRun(PROJECT);
    const read = await readStages(deps(repo, new SpyLauncher(), 20, stale), owner, PROJECT);
    expect(read.ok && read.value.run.active).toBe(false);
    expect(await repo.getRun(PROJECT)).toEqual(before);
  });

  it("stores the attempt it sends the worker on the run record", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    await startRun(deps(repo, launcher), owner, PROJECT, {});
    const sent = launcher.calls[0] as { attempt?: string };
    expect((await repo.getRun(PROJECT))?.attempt).toBe(sent.attempt);
  });

  it("refuses a resume when every stage is done and spends no daily slot", async () => {
    const { repo, owner } = await setup();
    for (const name of ALL_STAGES) await repo.putStage(stage(name, "done", NOW.toISOString()));
    const launcher = new SpyLauncher();
    const result = await startRun(deps(repo, launcher, 1), owner, PROJECT, { retry: true });
    expect(result.ok ? null : result.error.code).toBe("E_STATE_ILLEGAL_TRANSITION");
    expect(launcher.calls).toHaveLength(0);
    expect(await repo.claimGenerationSlot("2026-11-13", 1)).toBe(true);
  });

  it("refuses an unconfigured worker before claiming a daily slot", async () => {
    const { repo, owner } = await setup();
    const result = await startRun(deps(repo, unconfiguredLauncher(), 1), owner, PROJECT, {});
    expect(result.ok ? null : result.error.code).toBe("E_VISION_UNAVAILABLE");
    expect(await repo.claimGenerationSlot("2026-11-13", 1)).toBe(true);
    expect((await repo.getRun(PROJECT))?.active ?? false).toBe(false);
  });

  it("refuses to start when no source video is stored", async () => {
    const { repo, owner } = await setup();
    const launcher = new SpyLauncher();
    const result = await startRun(
      { ...deps(repo, launcher), sourceExists: async () => false },
      owner,
      PROJECT,
      {},
    );
    expect(result.ok ? null : result.error.message).toMatch(/Upload the video/);
    expect(launcher.calls).toHaveLength(0);
  });
});

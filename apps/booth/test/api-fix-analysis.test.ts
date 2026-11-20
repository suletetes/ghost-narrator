// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import { cancelRun, settleStaleRun } from "../lib/analysis";
import { acceptInvite } from "../lib/gate";
import { RUN_LIVENESS_MS } from "../lib/limits";
import { MemoryRepository } from "../lib/repository/memory";
import type { RunRecord } from "../lib/repository/types";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-20T12:00:00.000Z");
const PROJECT = "n".repeat(32);
const OLD = new Date(NOW.getTime() - RUN_LIVENESS_MS - 1000).toISOString();

async function owner(repo: MemoryRepository): Promise<Session> {
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return accepted.value;
}

function staleRun(): RunRecord {
  return {
    active: true,
    cancelRequested: false,
    startedAt: OLD,
    updatedAt: OLD,
  };
}

function runningStage(): StageRecord {
  return {
    projectId: PROJECT,
    stage: "drafts",
    state: "running",
    failedShots: [],
    updatedAt: OLD,
  };
}

describe("F15: conditional run and stage writes", () => {
  it("putRunIfUnchanged / putStageIfUnchanged refuse a stale copy", async () => {
    const repo = new MemoryRepository();
    const run = staleRun();
    await repo.putRun(PROJECT, run);
    const newer = { ...run, updatedAt: NOW.toISOString() };
    expect(await repo.putRunIfUnchanged(PROJECT, newer, run)).toBe(true);
    expect(await repo.putRunIfUnchanged(PROJECT, run, run)).toBe(false);

    const stage = runningStage();
    await repo.putStage(stage);
    const done = { ...stage, state: "done" as const, updatedAt: NOW.toISOString() };
    expect(await repo.putStageIfUnchanged(done, stage)).toBe(true);
    expect(await repo.putStageIfUnchanged(stage, stage)).toBe(false);
  });

  it("settlement does not overwrite a stage the Worker finished while it was reading", async () => {
    class RacingRepo extends MemoryRepository {
      private raced = false;
      override async getStages(projectId: string): Promise<StageRecord[]> {
        const stages = await super.getStages(projectId);
        if (!this.raced) {
          this.raced = true;
          const finished: StageRecord = {
            ...runningStage(),
            state: "done",
            updatedAt: NOW.toISOString(),
          };
          await this.putStage(finished);
        }
        return stages;
      }
    }
    const repo = new RacingRepo();
    await repo.putRun(PROJECT, staleRun());
    await repo.putStage(runningStage());

    const after = await settleStaleRun({ repo, now: NOW }, PROJECT);
    expect(after?.active).toBe(true);
    const stored = (await repo.getStages(PROJECT)).find((s) => s.stage === "drafts");
    expect(stored?.state).toBe("done");
    expect(stored?.errorCode).toBeUndefined();
  });

  it("cancel retries after a concurrent Worker update instead of failing", async () => {
    class RacingRepo extends MemoryRepository {
      private raced = false;
      override async putRunIfUnchanged(
        projectId: string,
        run: RunRecord,
        expected: RunRecord,
      ): Promise<boolean> {
        if (!this.raced) {
          this.raced = true;
          await this.putRun(projectId, {
            ...expected,
            updatedAt: new Date(NOW.getTime() - 1000).toISOString(),
          });
          return false;
        }
        return super.putRunIfUnchanged(projectId, run, expected);
      }
    }
    const repo = new RacingRepo();
    const session = await owner(repo);
    await repo.putProject({
      id: PROJECT,
      title: "Clip",
      videoKey: `projects/${PROJECT}/source`,
      durationMs: 60_000,
      state: "created",
      createdAt: "2026-11-20T10:00:00.000Z",
      ownerSessionId: session.id,
    });
    await repo.putRun(PROJECT, staleRun());
    // Settle first with a normal repo so the run is active and not stale for the cancel read.
    await repo.putRun(PROJECT, {
      ...staleRun(),
      startedAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });

    const r = await cancelRun({ repo, now: NOW }, session, PROJECT);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.run.cancelRequested).toBe(true);
    expect((await repo.getRun(PROJECT))?.cancelRequested).toBe(true);
  });
});

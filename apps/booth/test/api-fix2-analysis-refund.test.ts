// @vitest-environment node
import type { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import type { Session } from "@ghost-narrator/core";
import { err, ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startRun, type RunLauncher } from "../lib/analysis";
import { utcDay } from "../lib/gate";
import { acceptInvite } from "../lib/gate";
import { DynamoRepository } from "../lib/repository/dynamo";
import { MemoryRepository } from "../lib/repository/memory";
import { resolveSession } from "../lib/session";
import { FakeDynamo } from "./support/fake-dynamo";

const NOW = new Date("2026-11-21T12:00:00.000Z");
const PROJECT = "a".repeat(32);

class FixedLauncher implements RunLauncher {
  calls = 0;
  constructor(private readonly result: Result<null>) {}
  async start(): Promise<Result<null>> {
    this.calls++;
    return this.result;
  }
}

async function describer(repo: MemoryRepository): Promise<Session> {
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return accepted.value;
}

async function setup(repo: MemoryRepository, owner: Session): Promise<void> {
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "created",
    createdAt: "2026-11-21T10:00:00.000Z",
    ownerSessionId: owner.id,
  });
}

afterEach(() => vi.unstubAllEnvs());

describe("generation slot refund on a failed worker launch (audit finding 4)", () => {
  it("returns the claimed slot when the launcher fails", async () => {
    vi.stubEnv("PER_SESSION_GENERATION_CAP", undefined);
    vi.stubEnv("PER_ADDRESS_GENERATION_CAP", undefined);
    const repo = new MemoryRepository();
    const owner = await describer(repo);
    await setup(repo, owner);
    const refund = vi.spyOn(repo, "refundGenerationSlot");
    const launcher = new FixedLauncher(err("E_INTERNAL", "launch failed"));
    const day = utcDay(NOW);

    const started = await startRun({ repo, launcher, now: NOW, cap: 1 }, owner, PROJECT, {});
    expect(started.ok).toBe(false);
    expect(launcher.calls).toBe(1);
    expect(refund).toHaveBeenCalledOnce();
    expect(refund).toHaveBeenCalledWith(day, expect.objectContaining({ sessionId: owner.id }));
    // The run was deactivated as before, and the slot is available again.
    expect((await repo.getRun(PROJECT))?.active).toBe(false);
    expect(await repo.claimGenerationSlot(day, 1)).toBe(true);
    expect(await repo.claimGenerationSlot(day, 1)).toBe(false);
  });

  it("does not refund when the launch succeeded", async () => {
    const repo = new MemoryRepository();
    const owner = await describer(repo);
    await setup(repo, owner);
    const refund = vi.spyOn(repo, "refundGenerationSlot");
    const started = await startRun(
      { repo, launcher: new FixedLauncher(ok(null)), now: NOW, cap: 5 },
      owner,
      PROJECT,
      {},
    );
    expect(started.ok).toBe(true);
    expect(refund).not.toHaveBeenCalled();
  });

  it("does not refund when the gate itself refused", async () => {
    const repo = new MemoryRepository();
    const owner = await describer(repo);
    await setup(repo, owner);
    const refund = vi.spyOn(repo, "refundGenerationSlot");
    const launcher = new FixedLauncher(ok(null));
    const started = await startRun({ repo, launcher, now: NOW, cap: 0 }, owner, PROJECT, {});
    expect(started.ok).toBe(false);
    expect(launcher.calls).toBe(0);
    expect(refund).not.toHaveBeenCalled();
  });
});

describe("DynamoDB slot refund (audit finding 4)", () => {
  function repo(): DynamoRepository {
    return new DynamoRepository(new FakeDynamo() as unknown as DynamoDBClient, "table");
  }

  it("decrements the claimed buckets but never below zero", async () => {
    const store = repo();
    const day = "2026-11-21";
    const scopes = { sessionId: "s1", sessionCap: 2, address: "a1", addressCap: 2 };
    expect(await store.claimGenerationSlot(day, 2, scopes)).toBe(true);
    expect(await store.claimGenerationSlot(day, 2, scopes)).toBe(true);
    expect(await store.claimGenerationSlot(day, 2, scopes)).toBe(false);

    await store.refundGenerationSlot(day, scopes);
    expect(await store.claimGenerationSlot(day, 2, scopes)).toBe(true);

    // Refunding a bucket that was never claimed is a no-op.
    await store.refundGenerationSlot("never-used-day", scopes);
    expect(await store.claimGenerationSlot("never-used-day", 1)).toBe(true);
  });
});

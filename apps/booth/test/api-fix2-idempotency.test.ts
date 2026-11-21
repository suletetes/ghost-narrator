// @vitest-environment node
import type { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { describe, expect, it, vi } from "vitest";
import {
  PENDING_CLAIM_MS,
  acquireIdempotency,
  completedIdempotency,
  pendingIdempotency,
} from "../lib/idempotency";
import { DynamoRepository } from "../lib/repository/dynamo";
import { MemoryRepository } from "../lib/repository/memory";
import { FakeDynamo } from "./support/fake-dynamo";

const NOW_MS = Date.parse("2026-11-21T12:00:00.000Z");
const LONG_AGO = new Date(NOW_MS - 60_000).toISOString();
const LATER = new Date(NOW_MS + PENDING_CLAIM_MS).toISOString();

describe("pending idempotency claims (audit finding 2)", () => {
  it("keeps a pending claim alive past the 300 s route limit", async () => {
    const repo = new MemoryRepository();
    const scope = "export|p:p1|s1|mix";
    const acquired = await acquireIdempotency(repo, scope, NOW_MS);
    expect(acquired).toEqual({ kind: "claim" });
    const stored = await repo.getIdempotency(scope);
    expect(stored?.pending).toBe(true);
    expect(Date.parse(stored?.expiresAt ?? "") - NOW_MS).toBe(PENDING_CLAIM_MS);
    expect(PENDING_CLAIM_MS).toBeGreaterThan(300_000);
  });

  it("takes over an expired claim with a compare-and-swap on the record it read", async () => {
    const repo = new MemoryRepository();
    const scope = "export|p:p1|s1|mix";
    await repo.putIdempotency(scope, pendingIdempotency(LONG_AGO));
    const takeover = vi.spyOn(repo, "takeoverIdempotency");

    const acquired = await acquireIdempotency(repo, scope, NOW_MS);
    expect(acquired).toEqual({ kind: "claim" });
    expect(takeover).toHaveBeenCalledOnce();
    expect((await repo.getIdempotency(scope))?.expiresAt).toBe(LATER);
  });

  it("lets only one of two readers take over the same expired claim", async () => {
    const repo = new MemoryRepository();
    const scope = "export|p:p1|s1|mix";
    await repo.putIdempotency(scope, pendingIdempotency(LONG_AGO));
    const seenByFirst = await repo.getIdempotency(scope);
    const seenBySecond = await repo.getIdempotency(scope);
    expect(seenByFirst).not.toBeNull();
    expect(seenBySecond).not.toBeNull();

    expect(await repo.takeoverIdempotency(scope, seenByFirst!, pendingIdempotency(LATER))).toBe(
      true,
    );
    expect(
      await repo.takeoverIdempotency(
        scope,
        seenBySecond!,
        pendingIdempotency(new Date(NOW_MS + 2 * PENDING_CLAIM_MS).toISOString()),
      ),
    ).toBe(false);
    expect((await repo.getIdempotency(scope))?.expiresAt).toBe(LATER);
  });

  it("shortens the expiry only when the final response is stored", async () => {
    const repo = new MemoryRepository();
    const scope = "export|p:p1|s1|mix";
    const responseExpiry = new Date(NOW_MS + 60_000).toISOString();
    await acquireIdempotency(repo, scope, NOW_MS);
    expect((await repo.getIdempotency(scope))?.expiresAt).toBe(LATER);
    expect(
      await repo.finalizeIdempotency(scope, completedIdempotency({ ok: true }, responseExpiry)),
    ).toBe(true);
    const stored = await repo.getIdempotency(scope);
    expect(stored?.response).toEqual({ ok: true });
    expect(stored?.expiresAt).toBe(responseExpiry);
  });
});

describe("DynamoDB idempotency takeover (audit finding 2)", () => {
  function repo(): DynamoRepository {
    return new DynamoRepository(new FakeDynamo() as unknown as DynamoDBClient, "table");
  }

  it("only one conditional takeover of an expired claim succeeds", async () => {
    const store = repo();
    const scope = "export|p:p1|s1|mix";
    await store.putIdempotency(scope, pendingIdempotency(LONG_AGO));
    const seenByFirst = await store.getIdempotency(scope);
    const seenBySecond = await store.getIdempotency(scope);
    expect(seenByFirst).not.toBeNull();
    expect(seenBySecond).not.toBeNull();

    expect(await store.takeoverIdempotency(scope, seenByFirst!, pendingIdempotency(LATER))).toBe(
      true,
    );
    expect(
      await store.takeoverIdempotency(
        scope,
        seenBySecond!,
        pendingIdempotency(new Date(NOW_MS + 2 * PENDING_CLAIM_MS).toISOString()),
      ),
    ).toBe(false);
    expect((await store.getIdempotency(scope))?.expiresAt).toBe(LATER);
  });

  it("gives acquireIdempotency a long-lived claim on DynamoDB too", async () => {
    const store = repo();
    const scope = "export|p:p1|s1|mix";
    expect(await acquireIdempotency(store, scope, NOW_MS)).toEqual({ kind: "claim" });
    expect((await store.getIdempotency(scope))?.expiresAt).toBe(LATER);
  });
});

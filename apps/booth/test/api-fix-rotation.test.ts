// @vitest-environment node
import { TransactWriteItemsCommand, type DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { describe, expect, it } from "vitest";
import { DynamoRepository } from "../lib/repository/dynamo";
import { MemoryRepository } from "../lib/repository/memory";
import type { SessionRecord } from "../lib/repository/types";
import { hashSessionToken, resolveSession, rotateSessionToken } from "../lib/session";

const NOW = new Date("2026-11-20T12:00:00.000Z");

function record(
  idHash: string,
  sessionClass: "visitor" | "describer",
  sessionId?: string,
): SessionRecord {
  return {
    idHash,
    class: sessionClass,
    createdAt: NOW.toISOString(),
    expiresAt: new Date(NOW.getTime() + 1_000_000).toISOString(),
    ...(sessionId !== undefined ? { sessionId } : {}),
  };
}

describe("F11: session token rotation is one atomic swap", () => {
  it("creates the new key, expires the old one, and keeps the session id (memory)", async () => {
    const repo = new MemoryRepository();
    const first = await resolveSession(new Request("http://localhost/"), repo, NOW);
    if (!first.ok || !first.value.newToken) throw new Error("setup failed");
    const oldToken = first.value.newToken;
    const oldKey = hashSessionToken(oldToken);
    await repo.putSession({ ...record(oldKey, "describer", first.value.session.id) });

    const rotated = await rotateSessionToken(repo, oldKey, NOW);
    expect(rotated.ok).toBe(true);
    if (!rotated.ok) return;
    const newKey = hashSessionToken(rotated.value);
    expect(newKey).not.toBe(oldKey);

    const newRecord = await repo.getSession(newKey);
    expect(newRecord).toMatchObject({ class: "describer", sessionId: first.value.session.id });
    const oldRecord = await repo.getSession(oldKey);
    expect(oldRecord).toMatchObject({ class: "visitor", expiresAt: NOW.toISOString() });
  });

  it("changes nothing when the old record no longer matches (memory)", async () => {
    const repo = new MemoryRepository();
    const old = record("old", "describer", "stable");
    await repo.putSession(old);
    const fresh = record("fresh", "describer", "stable");
    const expired = { ...old, class: "visitor" as const, expiresAt: NOW.toISOString() };
    const okSwap = await repo.rotateSessionToken("old", old, fresh, expired);
    expect(okSwap).toBe(true);
    // A second attempt passes a stale `old` copy: the stored body is now `expired`.
    const again = await repo.rotateSessionToken("old", old, record("again", "describer"), expired);
    expect(again).toBe(false);
    expect(await repo.getSession("again")).toBeNull();
    expect((await repo.getSession("fresh"))?.class).toBe("describer");
  });

  it("uses one TransactWriteItems with a free-key and a matching-body condition (dynamo)", async () => {
    const sent: unknown[] = [];
    const client = {
      async send(command: unknown) {
        sent.push(command);
        return {};
      },
    } as unknown as DynamoDBClient;
    const repo = new DynamoRepository(client, "t");
    const old = record("old", "describer", "stable");
    const fresh = record("fresh", "describer", "stable");
    const expired = { ...old, class: "visitor" as const, expiresAt: NOW.toISOString() };

    expect(await repo.rotateSessionToken("old", old, fresh, expired)).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toBeInstanceOf(TransactWriteItemsCommand);
    const command = sent[0] as TransactWriteItemsCommand;
    const items = command.input.TransactItems ?? [];
    expect(items).toHaveLength(2);
    expect(items[0]?.Put?.ConditionExpression).toBe("attribute_not_exists(sk)");
    expect(items[1]?.Put?.ConditionExpression).toBe("#body = :expected");
    expect(items[1]?.Put?.ExpressionAttributeValues?.[":expected"]?.S).toBe(JSON.stringify(old));
  });
});

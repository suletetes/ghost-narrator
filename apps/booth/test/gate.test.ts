// @vitest-environment node
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { describe, expect, it, vi } from "vitest";
import {
  acceptInvite,
  claimGeneration,
  dailyCapFrom,
  optionalCapFrom,
  runGatedPaidCall,
  utcDay,
} from "../lib/gate";
import { DynamoRepository } from "../lib/repository/dynamo";
import { MemoryRepository } from "../lib/repository/memory";
import type { BoothRepository } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import { FakeDynamo } from "./support/fake-dynamo";

const NOON = new Date("2026-11-13T12:00:00.000Z");
const INVITE = "hackathon-invite-code";

async function describerSession(repo: BoothRepository) {
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOON);
  if (!visitor.ok) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, INVITE, INVITE);
  if (!accepted.ok) throw new Error("setup failed");
  return accepted.value;
}

const backends: Array<[string, () => BoothRepository]> = [
  ["MemoryRepository", () => new MemoryRepository()],
  [
    "DynamoRepository (fake client)",
    () => new DynamoRepository(new FakeDynamo() as unknown as DynamoDBClient, "t"),
  ],
];

describe("daily cap setting", () => {
  it("defaults to 20 when unset or empty (A-15)", () => {
    expect(dailyCapFrom(undefined)).toBe(20);
    expect(dailyCapFrom("  ")).toBe(20);
  });

  it("reads a whole number, including 0", () => {
    expect(dailyCapFrom("5")).toBe(5);
    expect(dailyCapFrom("0")).toBe(0);
  });

  it("fails closed for a value that is not a whole number", () => {
    expect(dailyCapFrom("twenty")).toBe(0);
    expect(dailyCapFrom("-3")).toBe(0);
    expect(dailyCapFrom("1.5")).toBe(0);
  });

  it("leaves secondary caps unset when absent, and fails closed on a malformed value (BUG-012)", () => {
    expect(optionalCapFrom(undefined)).toBeUndefined();
    expect(optionalCapFrom("")).toBeUndefined();
    expect(optionalCapFrom("5")).toBe(5);
    expect(optionalCapFrom("0")).toBe(0);
    expect(optionalCapFrom("five")).toBe(0);
  });
});

describe("UTC day", () => {
  it("changes at 00:00 UTC", () => {
    expect(utcDay(new Date("2026-11-13T23:59:59.999Z"))).toBe("2026-11-13");
    expect(utcDay(new Date("2026-11-14T00:00:00.000Z"))).toBe("2026-11-14");
  });
});

describe.each(backends)("generation gate: %s", (_name, make) => {
  it("refuses a visitor with E_AUTH_INVITE", async () => {
    const repo = make();
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOON);
    if (!visitor.ok) throw new Error("setup failed");
    const r = await claimGeneration({ repo, session: visitor.value.session, now: NOON, cap: 20 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("E_AUTH_INVITE");
  });

  it("lets a describer claim up to the cap and then refuses with E_CAP_EXCEEDED", async () => {
    const repo = make();
    const session = await describerSession(repo);
    for (let i = 0; i < 2; i++) {
      expect((await claimGeneration({ repo, session, now: NOON, cap: 2 })).ok).toBe(true);
    }
    const third = await claimGeneration({ repo, session, now: NOON, cap: 2 });
    expect(third.ok).toBe(false);
    if (!third.ok) expect(third.error.code).toBe("E_CAP_EXCEEDED");
  });

  it("resets the count at 00:00 UTC", async () => {
    const repo = make();
    const session = await describerSession(repo);
    expect((await claimGeneration({ repo, session, now: NOON, cap: 1 })).ok).toBe(true);
    expect((await claimGeneration({ repo, session, now: NOON, cap: 1 })).ok).toBe(false);
    const nextDay = new Date("2026-11-14T00:00:01.000Z");
    expect((await claimGeneration({ repo, session, now: nextDay, cap: 1 })).ok).toBe(true);
  });

  it("refuses everything with a cap of 0", async () => {
    const repo = make();
    const session = await describerSession(repo);
    const r = await claimGeneration({ repo, session, now: NOON, cap: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("E_CAP_EXCEEDED");
  });

  it("enforces a per-session ceiling without limiting another session (BUG-012)", async () => {
    const repo = make();
    const a = await describerSession(repo);
    const b = await describerSession(repo);
    expect(
      (await claimGeneration({ repo, session: a, now: NOON, cap: 10, sessionCap: 1 })).ok,
    ).toBe(true);
    expect(
      (await claimGeneration({ repo, session: a, now: NOON, cap: 10, sessionCap: 1 })).ok,
    ).toBe(false);
    expect(
      (await claimGeneration({ repo, session: b, now: NOON, cap: 10, sessionCap: 1 })).ok,
    ).toBe(true);
  });

  it("enforces a per-address ceiling across different sessions (BUG-012)", async () => {
    const repo = make();
    const a = { ...(await describerSession(repo)), address: "1.2.3.4" };
    const b = { ...(await describerSession(repo)), address: "1.2.3.4" };
    const c = { ...(await describerSession(repo)), address: "5.6.7.8" };
    expect(
      (await claimGeneration({ repo, session: a, now: NOON, cap: 10, addressCap: 1 })).ok,
    ).toBe(true);
    expect(
      (await claimGeneration({ repo, session: b, now: NOON, cap: 10, addressCap: 1 })).ok,
    ).toBe(false);
    expect(
      (await claimGeneration({ repo, session: c, now: NOON, cap: 10, addressCap: 1 })).ok,
    ).toBe(true);
  });

  it("does not consume a global slot when a secondary cap refuses (BUG-012)", async () => {
    const repo = make();
    const a = await describerSession(repo);
    const b = await describerSession(repo);
    expect((await claimGeneration({ repo, session: a, now: NOON, cap: 3, sessionCap: 1 })).ok).toBe(
      true,
    );
    expect((await claimGeneration({ repo, session: a, now: NOON, cap: 3, sessionCap: 1 })).ok).toBe(
      false,
    );
    // The global counter has only the one successful claim, so another session gets both remaining slots.
    expect((await claimGeneration({ repo, session: b, now: NOON, cap: 3 })).ok).toBe(true);
    expect((await claimGeneration({ repo, session: b, now: NOON, cap: 3 })).ok).toBe(true);
    expect((await claimGeneration({ repo, session: b, now: NOON, cap: 3 })).ok).toBe(false);
  });

  it("makes no paid call on refusal, checked with a spy", async () => {
    const repo = make();
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOON);
    if (!visitor.ok) throw new Error("setup failed");
    const drafter = { draft: vi.fn(async () => "description") };
    const r = await runGatedPaidCall(
      { repo, session: visitor.value.session, now: NOON, cap: 20 },
      () => drafter.draft(),
    );
    expect(r.ok).toBe(false);
    expect(drafter.draft).not.toHaveBeenCalled();
  });

  it("calls the paid operation once when the gate passes", async () => {
    const repo = make();
    const session = await describerSession(repo);
    const drafter = { draft: vi.fn(async () => "description") };
    const r = await runGatedPaidCall({ repo, session, now: NOON, cap: 20 }, () => drafter.draft());
    expect(r).toEqual({ ok: true, value: "description" });
    expect(drafter.draft).toHaveBeenCalledTimes(1);
  });

  it("does not run the paid call when the cap is reached", async () => {
    const repo = make();
    const session = await describerSession(repo);
    const drafter = { draft: vi.fn(async () => "description") };
    await runGatedPaidCall({ repo, session, now: NOON, cap: 0 }, () => drafter.draft());
    expect(drafter.draft).not.toHaveBeenCalled();
  });
});

describe("invite acceptance", () => {
  it("marks the session as a describer when the code matches", async () => {
    const repo = new MemoryRepository();
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOON);
    if (!visitor.ok) throw new Error("setup failed");
    const r = await acceptInvite(repo, visitor.value.session, INVITE, INVITE);
    expect(r).toMatchObject({
      ok: true,
      value: { id: visitor.value.session.id, class: "describer" },
    });
  });

  it("leaves the session a visitor when the code is wrong or missing", async () => {
    const repo = new MemoryRepository();
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOON);
    if (!visitor.ok) throw new Error("setup failed");
    for (const wrong of ["nope", "", undefined, 42]) {
      const r = await acceptInvite(repo, visitor.value.session, wrong, INVITE);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe("E_AUTH_INVITE");
    }
    expect((await repo.getSession(visitor.value.session.id))?.class).toBe("visitor");
  });

  it("refuses when no invite code is configured", async () => {
    const repo = new MemoryRepository();
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOON);
    if (!visitor.ok) throw new Error("setup failed");
    const r = await acceptInvite(repo, visitor.value.session, "", "");
    expect(r.ok).toBe(false);
  });
});

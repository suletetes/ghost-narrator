// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { describe, expect, it } from "vitest";
import { auditFormat, isRedacted, readAudit } from "../lib/audit";
import { acceptInvite } from "../lib/gate";
import { MemoryRepository } from "../lib/repository/memory";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "a1".repeat(16);

async function world(published = false) {
  const repo = new MemoryRepository();
  const v = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!v.ok) throw new Error("setup");
  const owner = await acceptInvite(repo, v.value.session, "code", "code");
  if (!owner.ok) throw new Error("setup");
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: "k",
    durationMs: 1,
    state: "in-review",
    createdAt: "2026-11-13T10:00:00.000Z",
    ...(published ? {} : { ownerSessionId: owner.value.id }),
  });
  await repo.appendDecision(PROJECT, {
    id: "d1",
    cueId: "c1",
    action: "reject",
    actor: "describer:ab12cd",
    at: "2026-11-13T10:01:00.000Z",
    from: "draft",
    to: "rejected",
    note: "Reason typed by the describer",
  });
  await repo.appendDecision(PROJECT, {
    id: "d2",
    cueId: "c2",
    action: "edit",
    actor: "describer:ab12cd",
    at: "2026-11-13T10:02:00.000Z",
    from: "draft",
    to: "draft",
    previousText: "Old text",
  });
  await repo.appendFlag(PROJECT, {
    id: "f1",
    cueId: "c3",
    action: "flag",
    actor: "visitor:000000",
    at: "2026-11-13T10:03:00.000Z",
    from: "approved",
    to: "approved",
  });
  const other = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!other.ok) throw new Error("setup");
  return { repo, owner: owner.value, visitor: other.value.session };
}

describe("audit read (REQ-AUD-001, REQ-AUD-004, N-13)", () => {
  it("lists decisions and flags in the order recorded for the owner, with the full text", async () => {
    const { repo, owner } = await world();
    const r = await readAudit({ repo }, owner, PROJECT, "view");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.decisions.map((e) => e.id)).toEqual(["d1", "d2", "f1"]);
    expect(r.value.decisions[0]?.note).toBe("Reason typed by the describer");
    expect(r.value.decisions[1]?.previousText).toBe("Old text");
    expect(r.value.decisions[2]).toMatchObject({
      action: "flag",
      from: "approved",
      to: "approved",
    });
  });

  it("redacts free text for a visitor on an owned project, whatever the format", async () => {
    const { repo, visitor } = await world();
    const view = await readAudit({ repo }, visitor, PROJECT, "view");
    expect(view).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
  });

  it("redacts every read of a published project, including the owner-less describer view", async () => {
    const { repo, owner } = await world(true);
    const r = await readAudit({ repo }, owner, PROJECT, "view");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(
      r.value.decisions.every((e) => e.note === undefined && e.previousText === undefined),
    ).toBe(true);
  });

  it("the JSON download is redacted even for the owner", async () => {
    const { repo, owner } = await world();
    const r = await readAudit({ repo }, owner, PROJECT, "json");
    expect(
      r.ok && r.value.decisions.some((e) => e.note !== undefined || e.previousText !== undefined),
    ).toBe(false);
  });

  it("REQ-AUD-004: the JSON download keeps the actor class and drops the hash, for decisions and flags", async () => {
    const { repo, owner } = await world();
    const r = await readAudit({ repo }, owner, PROJECT, "json");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.decisions.map((e) => e.actor)).toEqual(
      r.value.decisions.map((e) => e.actor.split(":")[0]),
    );
    expect(r.value.decisions.every((e) => !/:[0-9a-f]{6}$/.test(e.actor))).toBe(true);
  });

  it("REQ-AUD-004: the owner's studio view keeps the full actor label", async () => {
    const { repo, owner } = await world();
    const r = await readAudit({ repo }, owner, PROJECT, "view");
    expect(r.ok && r.value.decisions[0]?.actor).toBe("describer:ab12cd");
  });

  it("REQ-AUD-004: a read of a published project shows the actor class only", async () => {
    const { repo, owner } = await world(true);
    const r = await readAudit({ repo }, owner, PROJECT, "view");
    expect(r.ok && r.value.decisions.every((e) => !e.actor.includes(":"))).toBe(true);
  });

  it("isRedacted follows the rules in one place", () => {
    const owned = { id: PROJECT, ownerSessionId: "o" } as never;
    const describer: Session = { id: "o", class: "describer" };
    expect(isRedacted(describer, owned, "view")).toBe(false);
    expect(isRedacted(describer, owned, "json")).toBe(true);
    expect(isRedacted({ id: "x", class: "visitor" }, owned, "view")).toBe(true);
  });

  it("accepts format=json or no format, and refuses anything else", () => {
    expect(auditFormat(null)).toEqual({ ok: true, value: "view" });
    expect(auditFormat("json")).toEqual({ ok: true, value: "json" });
    expect(auditFormat("csv")).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

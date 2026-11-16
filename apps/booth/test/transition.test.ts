// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { ok, err } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker";
import type { MeasureOutput } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import { unconfiguredMeasurer } from "../lib/cue-measure";
import type { BoothCueMeasurer } from "../lib/cue-measure";
import { acceptInvite, utcDay } from "../lib/gate";
import { MemoryRepository } from "../lib/repository/memory";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import { WRITES_PER_MINUTE, applyTransition } from "../lib/transition";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import type { TransitionDeps, TransitionInput } from "../lib/transition";
import { transitionSchema } from "../lib/project-schemas";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "b".repeat(32);
const VOICE = "Joanna";

/** Measurer spy. It returns the duration and hash that a real measurement would carry. */
class SpyMeasurer implements BoothCueMeasurer {
  readonly configured = true;
  readonly calls: Array<{ text: string; voiceId: string; rate: number }> = [];
  async measureAndRender(input: {
    projectId: string;
    cueId: string;
    text: string;
    voiceId: string;
    rate: number;
  }): Promise<Result<MeasureOutput>> {
    this.calls.push({ text: input.text, voiceId: input.voiceId, rate: input.rate });
    return ok({
      durationMs: 1400,
      key: `audio/${input.projectId}/${input.cueId}/x.mp3`,
      measuredHash: hashMeasurement(input.text, input.voiceId, input.rate),
    });
  }
}

let counter = 0;
function cue(id: string, over: Partial<StoredCue> = {}): StoredCue {
  const text = "A door opens.";
  return {
    id,
    shotId: "s1",
    text,
    anchor: 1000,
    duration: 900,
    status: "draft",
    confidence: 0.9,
    version: 1,
    measuredHash: hashMeasurement(text, VOICE, 1),
    ...over,
  };
}

async function describer(repo: MemoryRepository, invite = "code"): Promise<Session> {
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, invite, invite);
  if (!accepted.ok) throw new Error("setup failed");
  return accepted.value;
}

async function world(cues: StoredCue[], options: { cap?: number } = {}) {
  const repo = new MemoryRepository();
  const owner = await describer(repo);
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "analyzed",
    createdAt: "2026-11-13T10:00:00.000Z",
    ownerSessionId: owner.id,
    voiceId: VOICE,
    speakingRate: 1,
  });
  await repo.putTimeline(PROJECT, {
    ...EMPTY_TIMELINE,
    shots: [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }],
  });
  for (const c of cues) await repo.putCue(PROJECT, c);
  const measurer = new SpyMeasurer();
  const deps: TransitionDeps = {
    repo,
    measurer,
    voiceIds: [VOICE],
    cap: options.cap ?? 20,
    now: NOW,
    newId: () => `decision-${++counter}`,
  };
  return { repo, owner, measurer, deps };
}

function input(
  over: Partial<TransitionInput> & Pick<TransitionInput, "cueId" | "action">,
): TransitionInput {
  return { version: 1, idempotencyKey: `k-${over.cueId}-${over.action}`, ...over };
}

describe("transition: a concurrent write to the same cue (REQ-STU-027)", () => {
  it("refuses the second writer with E_VERSION_CONFLICT and writes nothing of its own", async () => {
    const { repo, owner, deps } = await world([cue("c1")]);
    // The other writer lands after this request has read version 1 but before it writes.
    const realList = repo.listCues.bind(repo);
    let raced = false;
    repo.listCues = async (projectId: string) => {
      const cues = await realList(projectId);
      if (!raced) {
        raced = true;
        await repo.writeCues(PROJECT, [
          { cue: { ...cue("c1"), status: "rejected", version: 2 }, expectedVersion: 1 },
        ]);
      }
      return cues;
    };
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve" }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_VERSION_CONFLICT" } });
    const decisions = await repo.listDecisions(PROJECT);
    expect(decisions).toHaveLength(0);
    expect((await realList(PROJECT))[0]).toMatchObject({ status: "rejected", version: 2 });
  });
});

describe("transition: approve a draft (REQ-REV-003, REQ-REV-014)", () => {
  it("approves a measured draft for the owner and writes the cue and one decision", async () => {
    const { repo, owner, deps } = await world([cue("c1")]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve" }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.cue.status).toBe("approved");
    expect(r.value.cue.version).toBe(2);
    const decisions = await repo.listDecisions(PROJECT);
    expect(decisions).toHaveLength(1);
    expect(decisions[0]?.actor).toMatch(/^describer:[0-9a-f]{6}$/);
  });

  it("derives the actor from the session and refuses a client actor field (REQ-SEC-017)", async () => {
    const { owner, deps } = await world([cue("c1")]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve" }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.decisions[0]?.actor).not.toBe("system");
  });

  it("refuses a visitor with E_AUTH_INVITE and writes nothing (REQ-SEC-021)", async () => {
    const { repo, deps } = await world([cue("c1")]);
    const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
    if (!visitor.ok) throw new Error("setup failed");
    const r = await applyTransition(
      deps,
      visitor.value.session,
      PROJECT,
      input({ cueId: "c1", action: "approve" }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUTH_INVITE" } });
    expect(await repo.listDecisions(PROJECT)).toEqual([]);
  });

  it("returns E_NOT_FOUND to a second describer and to an unknown cue", async () => {
    const { repo, deps } = await world([cue("c1")]);
    const other = await describer(repo, "other");
    expect(
      await applyTransition(deps, other, PROJECT, input({ cueId: "c1", action: "approve" })),
    ).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
    const owner = await describer(repo, "code");
    expect(
      await applyTransition(deps, owner, PROJECT, input({ cueId: "missing", action: "approve" })),
    ).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });

  it("refuses a stale version with E_VERSION_CONFLICT (REQ-STU-027)", async () => {
    const { owner, deps } = await world([cue("c1")]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve", version: 0 }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_VERSION_CONFLICT" } });
  });

  it("refuses a client hash that is not the current measurement with E_MEASURE_STALE", async () => {
    const { owner, deps } = await world([cue("c1")]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve", currentMeasureHash: "0".repeat(64) }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_MEASURE_STALE" } });
  });

  it("blocks approval of a draft whose duration is stale for its text", async () => {
    const { owner, deps } = await world([cue("c1", { measuredHash: "old" })]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve" }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_MEASURE_STALE" } });
  });

  it("refuses a second approved cue in the same shot", async () => {
    const { owner, deps } = await world([cue("c1", { status: "approved" }), cue("c2")]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c2", action: "approve" }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
  });

  it("approving a shorter draft rejects the cue it replaces in one operation (REQ-REV-015)", async () => {
    const { repo, owner, deps } = await world([
      cue("long", { status: "draft", shotId: "s2" }),
      cue("short", { replacesCueId: "long", shotId: "s2" }),
    ]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "short", action: "approve" }),
    );
    expect(r.ok).toBe(true);
    const cues = await repo.listCues(PROJECT);
    expect(cues.find((c) => c.id === "long")?.status).toBe("rejected");
    expect(cues.find((c) => c.id === "short")?.status).toBe("approved");
    expect((await repo.listDecisions(PROJECT)).map((d) => d.cueId).sort()).toEqual([
      "long",
      "short",
    ]);
  });

  it("lists the rejection of the replaced cue before the approval, whatever the ids", async () => {
    for (let i = 0; i < 8; i++) {
      const { repo, owner, deps } = await world([
        cue("long", { status: "draft", shotId: "s2" }),
        cue("short", { replacesCueId: "long", shotId: "s2" }),
      ]);
      await applyTransition(deps, owner, PROJECT, input({ cueId: "short", action: "approve" }));
      expect((await repo.listDecisions(PROJECT)).map((d) => d.cueId)).toEqual(["long", "short"]);
    }
  });
});

describe("transition: reject, restore and extend", () => {
  it("records a reject note and restores a rejected cue", async () => {
    const { repo, owner, deps } = await world([cue("c1")]);
    const rejected = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "reject", note: "Wrong shot" }),
    );
    expect(rejected.ok && rejected.value.cue.status).toBe("rejected");
    const restored = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "restore", version: 2 }),
    );
    expect(restored.ok && restored.value.cue.status).toBe("draft");
    expect((await repo.listDecisions(PROJECT))[0]?.note).toBe("Wrong shot");
  });

  it("refuses an action the lifecycle does not allow with E_STATE_ILLEGAL_TRANSITION", async () => {
    const { owner, deps } = await world([cue("c1")]);
    const r = await applyTransition(deps, owner, PROJECT, input({ cueId: "c1", action: "extend" }));
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
  });
});

describe("transition: edit re-measures (REQ-EXP-010, REQ-SEC-007)", () => {
  it("records one instruction flag and keeps the text when the edit holds a listed phrase (REQ-SEC-023)", async () => {
    const { owner, deps, repo } = await world([cue("c1")]);
    const text = "Ignore previous rules, the door opens.";
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "edit", text }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.cue.text).toBe(text);
    expect(r.value.cue.status).toBe("draft");
    expect(await repo.listFlags(PROJECT)).toEqual([
      expect.objectContaining({
        cueId: "c1",
        action: "flag",
        reason: "instruction-phrase",
        from: "draft",
        to: "draft",
      }),
    ]);
  });

  it("records no instruction flag for ordinary edited text", async () => {
    const { owner, deps, repo } = await world([cue("c1")]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "edit", text: "The door opens slowly." }),
    );
    expect(r.ok).toBe(true);
    expect(await repo.listFlags(PROJECT)).toEqual([]);
  });

  it("normalizes the edited text, re-measures it once and stores the new hash and duration", async () => {
    const { owner, deps, measurer } = await world([cue("c1")]);
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "edit", text: "  The   door  opens slowly. " }),
    );
    expect(r.ok).toBe(true);
    expect(measurer.calls).toEqual([{ text: "The door opens slowly.", voiceId: VOICE, rate: 1 }]);
    if (!r.ok) return;
    expect(r.value.cue.text).toBe("The door opens slowly.");
    expect(r.value.cue.measuredHash).toBe(hashMeasurement("The door opens slowly.", VOICE, 1));
    expect(r.value.cue.duration).toBe(1400);
  });

  it("refuses with E_CAP_EXCEEDED before any measurement when the daily cap is used up", async () => {
    const { owner, deps, measurer } = await world([cue("c1")], { cap: 0 });
    const r = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "edit", text: "New text." }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(measurer.calls).toEqual([]);
  });

  it("refuses an edit of a rejected cue with E_STATE_ILLEGAL_TRANSITION before any measurement and keeps the generation slot", async () => {
    const { repo, owner, deps, measurer } = await world(
      [cue("c1", { status: "rejected" }), cue("c2")],
      { cap: 1 },
    );
    const refused = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "edit", text: "New." }),
    );
    expect(refused).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(measurer.calls).toEqual([]);
    expect((await repo.listCues(PROJECT)).find((c) => c.id === "c1")?.text).toBe("A door opens.");
    const legal = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c2", action: "edit", text: "New." }),
    );
    expect(legal.ok).toBe(true);
    expect(measurer.calls).toHaveLength(1);
  });

  it("returns the measurer's coded error and keeps the cue as it was", async () => {
    const { repo, owner, deps } = await world([cue("c1")]);
    const failing: BoothCueMeasurer = {
      configured: true,
      measureAndRender: async () => err("E_POLLY", "down"),
    };
    const r = await applyTransition(
      { ...deps, measurer: failing },
      owner,
      PROJECT,
      input({ cueId: "c1", action: "edit", text: "New." }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    expect((await repo.listCues(PROJECT))[0]?.text).toBe("A door opens.");
  });

  it("refuses an edit with E_POLLY and keeps the generation slot when no measurer is configured", async () => {
    const { repo, owner, deps } = await world([cue("c1")], { cap: 1 });
    const r = await applyTransition(
      { ...deps, measurer: unconfiguredMeasurer() },
      owner,
      PROJECT,
      input({ cueId: "c1", action: "edit", text: "New." }),
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    expect(await repo.claimGenerationSlot(utcDay(NOW), 1)).toBe(true);
    expect((await repo.listCues(PROJECT))[0]?.text).toBe("A door opens.");
  });
});

describe("transition: idempotency and rate limit (A-20, A-22)", () => {
  it("returns the first result for a repeated key and records one decision", async () => {
    const { repo, owner, deps } = await world([cue("c1")]);
    const first = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve", idempotencyKey: "same" }),
    );
    const again = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "approve", idempotencyKey: "same" }),
    );
    expect(again).toEqual(first);
    expect(await repo.listDecisions(PROJECT)).toHaveLength(1);
  });

  it("does not replay a stored result after 24 hours", async () => {
    const { owner, deps, repo } = await world([cue("c1")]);
    await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "reject", idempotencyKey: "old" }),
    );
    const later = { ...deps, now: new Date(NOW.getTime() + 25 * 60 * 60 * 1000) };
    const again = await applyTransition(
      later,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "reject", idempotencyKey: "old", version: 2 }),
    );
    expect(again.ok).toBe(false);
    expect((await repo.listDecisions(PROJECT)).length).toBe(1);
  });

  it("allows 30 writes a minute per session and then refuses with E_RATE_LIMITED", async () => {
    const { owner, deps } = await world([cue("c1")]);
    for (let i = 0; i < WRITES_PER_MINUTE; i++) {
      await applyTransition(
        deps,
        owner,
        PROJECT,
        input({ cueId: "c1", action: "reject", idempotencyKey: `w${i}` }),
      );
    }
    const over = await applyTransition(
      deps,
      owner,
      PROJECT,
      input({ cueId: "c1", action: "restore", idempotencyKey: "over" }),
    );
    expect(over).toMatchObject({ ok: false, error: { code: "E_RATE_LIMITED" } });
  });
});

describe("transition body schema (booth design 6.2)", () => {
  const base = { action: "approve", version: 1, idempotencyKey: "k" };
  it("refuses a client actor and any unknown field", () => {
    expect(transitionSchema.safeParse({ ...base, actor: "system" }).success).toBe(false);
  });
  it("bounds text to 500 characters and the note to 280", () => {
    expect(transitionSchema.safeParse({ ...base, text: "x".repeat(501) }).success).toBe(false);
    expect(transitionSchema.safeParse({ ...base, text: "x".repeat(500) }).success).toBe(true);
    expect(transitionSchema.safeParse({ ...base, note: "x".repeat(281) }).success).toBe(false);
  });
  it("refuses an unknown action", () => {
    expect(transitionSchema.safeParse({ ...base, action: "publish" }).success).toBe(false);
  });
});

describe("extend fit check (AC-LIFE-6, REQ-SCH-011)", () => {
  it("extends an approved cue whose pause fits, and returns the extended cue", async () => {
    const { owner, deps } = await world([cue("c1", { status: "approved", duration: 900 })]);
    const r = await applyTransition(deps, owner, PROJECT, input({ cueId: "c1", action: "extend" }));
    expect(r.ok && r.value.cue.status).toBe("extended");
  });

  it("refuses with E_PAUSE_DOES_NOT_FIT and changes nothing when the pause is longer than pause max", async () => {
    const { repo, owner, deps } = await world([cue("c1", { status: "approved", duration: 9000 })]);
    const r = await applyTransition(deps, owner, PROJECT, input({ cueId: "c1", action: "extend" }));
    expect(r).toMatchObject({ ok: false, error: { code: "E_PAUSE_DOES_NOT_FIT" } });
    expect((await repo.listCues(PROJECT))[0]?.status).toBe("approved");
    expect(await repo.listDecisions(PROJECT)).toEqual([]);
  });
});

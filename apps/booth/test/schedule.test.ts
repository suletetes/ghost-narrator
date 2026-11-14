// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { DEFAULT_SCHEDULER_CONFIG, schedule } from "@ghost-narrator/core";
import { describe, expect, it } from "vitest";
import { acceptInvite } from "../lib/gate";
import { scheduleForClient } from "../lib/useSchedule";
import { speechSchema, scheduleSchema } from "../lib/project-schemas";
import { MemoryRepository } from "../lib/repository/memory";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import type { StoredCue } from "../lib/repository/types";
import {
  mayShorten,
  editSpeech,
  runSchedule,
  scheduleInput,
  SPEECH_MAX_SPANS,
} from "../lib/schedule";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "d".repeat(32);
const SHOTS = [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }];

function cue(id: string, over: Partial<StoredCue> = {}): StoredCue {
  return {
    id,
    shotId: "s1",
    text: `Cue ${id}.`,
    anchor: 5000,
    duration: 900,
    status: "approved",
    confidence: 0.9,
    version: 1,
    measuredHash: "h",
    ...over,
  };
}

async function world(options: { cues?: StoredCue[] } = {}) {
  const repo = new MemoryRepository();
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok) throw new Error("setup failed");
  const owner = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!owner.ok) throw new Error("setup failed");
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "analyzed",
    createdAt: "2026-11-13T10:00:00.000Z",
    ownerSessionId: owner.value.id,
  });
  await repo.putTimeline(PROJECT, { ...EMPTY_TIMELINE, shots: SHOTS });
  for (const c of options.cues ?? []) await repo.putCue(PROJECT, c);
  let n = 0;
  const deps = { repo, now: NOW, newId: () => `id-${++n}` };
  return { repo, owner: owner.value, visitor: visitor.value.session, deps };
}

describe("schedule on the server (REQ-STU-003, REQ-SCH-013)", () => {
  it("returns the core schedule for the stored inputs", async () => {
    const { repo, owner } = await world({ cues: [cue("c1")] });
    await repo.putTimeline(PROJECT, {
      ...EMPTY_TIMELINE,
      shots: SHOTS,
      version: 1,
      speech: [{ id: "sp1", start: 0, end: 2000 }],
    });
    const r = await runSchedule({ repo }, owner, PROJECT);
    expect(r.ok).toBe(true);
    const expected = schedule(
      scheduleInput(
        60_000,
        {
          ...EMPTY_TIMELINE,
          shots: SHOTS,
          version: 1,
          speech: [{ id: "sp1", start: 0, end: 2000 }],
        },
        [cue("c1")],
      ),
    );
    expect(r).toEqual(expected);
  });

  it("the browser function and the server return the same result for the same input", async () => {
    const cues = [cue("c1"), cue("c2", { anchor: 9000 })];
    const timeline = {
      ...EMPTY_TIMELINE,
      shots: SHOTS,
      speech: [{ id: "sp1", start: 4000, end: 6000 }],
    };
    const input = scheduleInput(60_000, timeline, cues);
    expect(scheduleForClient(input)).toEqual(schedule(input));
    expect(input.config).toEqual(DEFAULT_SCHEDULER_CONFIG);
  });

  it("refuses more than 200 cues with E_VALIDATION", async () => {
    const cues = Array.from({ length: 201 }, (_, i) => cue(`c${i}`));
    const { repo, owner } = await world({ cues });
    expect(await runSchedule({ repo }, owner, PROJECT)).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("refuses a visitor with E_AUTH_INVITE and a second describer with E_NOT_FOUND", async () => {
    const { repo, visitor } = await world();
    expect(await runSchedule({ repo }, visitor, PROJECT)).toMatchObject({
      ok: false,
      error: { code: "E_AUTH_INVITE" },
    });
    const other: Session = { id: "other", class: "describer" };
    expect(await runSchedule({ repo }, other, PROJECT)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
});

describe("speech map edits (REQ-SPC-005, REQ-AUD-006)", () => {
  it("adds, resizes and removes spans, and records one correction for each change", async () => {
    const { repo, owner, deps } = await world();
    await repo.putTimeline(PROJECT, {
      ...EMPTY_TIMELINE,
      shots: SHOTS,
      version: 1,
      speech: [
        { id: "keep", start: 0, end: 1000 },
        { id: "drop", start: 2000, end: 3000 },
      ],
    });
    const r = await editSpeech(deps, owner, PROJECT, {
      version: 1,
      spans: [
        { id: "keep", start: 0, end: 1500 },
        { start: 5000, end: 6000 },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.version).toBe(2);
    const stored = await repo.getTimeline(PROJECT);
    const ops = stored?.corrections.map((c) =>
      c.before === null ? "add" : c.after === null ? "remove" : "resize",
    );
    expect(ops?.sort()).toEqual(["add", "remove", "resize"]);
    for (const c of stored?.corrections ?? []) {
      expect(c.actor).toMatch(/^describer:[0-9a-f]{6}$/);
      expect(c.at).toBe(NOW.toISOString());
    }
  });

  it("refuses a write that lost a race and keeps the other writer's speech map", async () => {
    const { repo, owner, deps } = await world();
    await repo.putTimeline(PROJECT, {
      ...EMPTY_TIMELINE,
      shots: SHOTS,
      version: 1,
      speech: [{ id: "keep", start: 0, end: 1000 }],
    });
    // Another describer saves between this request's read (version 1) and its write.
    const realGet = repo.getTimeline.bind(repo);
    let raced = false;
    repo.getTimeline = async (projectId: string) => {
      const read = await realGet(projectId);
      if (!raced) {
        raced = true;
        await repo.writeTimeline(
          PROJECT,
          {
            ...EMPTY_TIMELINE,
            shots: SHOTS,
            version: 2,
            speech: [{ id: "keep", start: 0, end: 1200 }],
          },
          1,
        );
      }
      return read;
    };
    const r = await editSpeech(deps, owner, PROJECT, {
      version: 1,
      spans: [{ id: "keep", start: 0, end: 1500 }],
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VERSION_CONFLICT" } });
    expect((await realGet(PROJECT))?.speech).toEqual([{ id: "keep", start: 0, end: 1200 }]);
  });

  it("refuses a stale version with E_VERSION_CONFLICT and writes nothing", async () => {
    const { repo, owner, deps } = await world();
    await repo.putTimeline(PROJECT, { ...EMPTY_TIMELINE, shots: SHOTS, version: 3, speech: [] });
    const r = await editSpeech(deps, owner, PROJECT, { version: 2, spans: [] });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VERSION_CONFLICT" } });
    expect((await repo.getTimeline(PROJECT))?.version).toBe(3);
  });

  it("refuses an id that is not part of the project", async () => {
    const { owner, deps } = await world();
    const r = await editSpeech(deps, owner, PROJECT, {
      version: 0,
      spans: [{ id: "nope", start: 0, end: 10 }],
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("refuses duplicate ids", async () => {
    const { repo, owner, deps } = await world();
    await repo.putTimeline(PROJECT, {
      ...EMPTY_TIMELINE,
      shots: SHOTS,
      version: 1,
      speech: [{ id: "a", start: 0, end: 10 }],
    });
    const r = await editSpeech(deps, owner, PROJECT, {
      version: 1,
      spans: [
        { id: "a", start: 0, end: 10 },
        { id: "a", start: 0, end: 10 },
      ],
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("writes nothing and keeps the version when the submission changes nothing", async () => {
    const { repo, owner, deps } = await world();
    await repo.putTimeline(PROJECT, {
      ...EMPTY_TIMELINE,
      shots: SHOTS,
      version: 1,
      speech: [{ id: "a", start: 0, end: 10 }],
    });
    const r = await editSpeech(deps, owner, PROJECT, {
      version: 1,
      spans: [{ id: "a", start: 0, end: 10 }],
    });
    expect(r.ok && r.value.version).toBe(1);
    expect((await repo.getTimeline(PROJECT))?.corrections).toEqual([]);
  });

  it("the body schema caps spans at 500 and refuses a span that does not end after it starts", () => {
    const many = Array.from({ length: SPEECH_MAX_SPANS + 1 }, (_, i) => ({ start: i, end: i + 1 }));
    expect(speechSchema.safeParse({ version: 0, spans: many }).success).toBe(false);
    expect(speechSchema.safeParse({ version: 0, spans: [{ start: 5, end: 5 }] }).success).toBe(
      false,
    );
    expect(speechSchema.safeParse({ version: 0, spans: [{ start: 0, end: 5 }] }).success).toBe(
      true,
    );
  });

  it("the schedule body takes an empty object only", () => {
    expect(scheduleSchema.safeParse({}).success).toBe(true);
    expect(scheduleSchema.safeParse({ extra: 1 }).success).toBe(false);
  });
});

describe("critic shortening cap (A-08, REQ-CRT-003)", () => {
  it("allows two shortened drafts per cue and refuses a third", () => {
    const original = cue("orig", { status: "rejected" });
    const first = cue("s1", { replacesCueId: "orig", status: "rejected" });
    const second = cue("s2", { replacesCueId: "orig", status: "rejected" });
    expect(mayShorten([original], "orig")).toBe(true);
    expect(mayShorten([original, first], "orig")).toBe(true);
    expect(mayShorten([original, first, second], "orig")).toBe(false);
    expect(mayShorten([original, first, second], "other")).toBe(true);
  });
});

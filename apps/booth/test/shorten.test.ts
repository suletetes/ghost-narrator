// @vitest-environment node
import { describe, expect, it } from "vitest";
import { err, ok } from "@ghost-narrator/core";
import type { Result, Session } from "@ghost-narrator/core";
import { utcDay, acceptInvite } from "../lib/gate";
import { MemoryRepository } from "../lib/repository/memory";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import { shortenCue } from "../lib/shorten";
import type { WorkerCaller } from "../lib/worker";

// REQ-CRT-003, REQ-CRT-007 (A-08): action A12 asks the Worker for a shorter draft of an unplaced cue.

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "e".repeat(32);
const SHOTS = [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }];
const HASH = "f".repeat(64);

function cue(id: string, over: Partial<StoredCue> = {}): StoredCue {
  return {
    id,
    shotId: "s1",
    text: "A long description of a bell ringing somewhere far away.",
    anchor: 5000,
    duration: 9000,
    status: "approved",
    confidence: 0.9,
    version: 1,
    measuredHash: HASH,
    ...over,
  };
}

async function describer(repo: MemoryRepository): Promise<Session> {
  const v = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!v.ok) throw new Error("setup");
  const a = await acceptInvite(repo, v.value.session, "code", "code");
  if (!a.ok) throw new Error("setup");
  return a.value;
}

async function visitor(repo: MemoryRepository): Promise<Session> {
  const v = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!v.ok) throw new Error("setup");
  return v.value.session;
}

async function world(
  cues: StoredCue[],
  speech: Array<{ id: string; start: number; end: number }> = [],
) {
  const repo = new MemoryRepository();
  const owner = await describer(repo);
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "in-review",
    createdAt: "2026-11-13T10:00:00.000Z",
    ownerSessionId: owner.id,
  });
  await repo.putTimeline(PROJECT, { ...EMPTY_TIMELINE, shots: SHOTS, speech });
  for (const c of cues) await repo.putCue(PROJECT, c);
  return { repo, owner };
}

function recordingWorker(
  reply: Result<unknown> = ok({ id: "d1", replacesCueId: "c1", status: "draft" }),
) {
  const calls: Array<Record<string, unknown>> = [];
  const worker: WorkerCaller = {
    async call(payload) {
      calls.push(payload);
      return reply;
    },
  };
  return { worker, calls };
}

// A speech span that covers the whole clip leaves no gap, so the approved cue is unplaced.
const ALL_SPEECH = [{ id: "all", start: 0, end: 60_000 }];

describe("shorten a cue that does not fit (REQ-CRT-003, A12)", () => {
  it("asks the worker for a shorter draft of an unplaced approved cue and returns the draft", async () => {
    const { repo, owner } = await world([cue("c1")], ALL_SPEECH);
    const { worker, calls } = recordingWorker();
    const r = await shortenCue({ repo, worker, now: NOW, cap: 5 }, owner, PROJECT, "c1");
    expect(r).toEqual({ ok: true, value: { id: "d1", replacesCueId: "c1", status: "draft" } });
    expect(calls).toEqual([{ kind: "shorten", projectId: PROJECT, cueId: "c1" }]);
  });

  it("refuses a placed cue, with no worker call", async () => {
    const { repo, owner } = await world([cue("c1")]);
    const { worker, calls } = recordingWorker();
    const r = await shortenCue({ repo, worker, now: NOW, cap: 5 }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(calls).toHaveLength(0);
  });

  it("refuses a cue that is not approved", async () => {
    const { repo, owner } = await world([cue("c1", { status: "draft" })], ALL_SPEECH);
    const { worker, calls } = recordingWorker();
    const r = await shortenCue({ repo, worker, now: NOW, cap: 5 }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(calls).toHaveLength(0);
  });

  it("refuses at the cap of two shortened drafts, with no worker call (A-08)", async () => {
    const drafts = [
      cue("d1", { status: "draft", replacesCueId: "c1" }),
      cue("d2", { status: "draft", replacesCueId: "c1" }),
    ];
    const { repo, owner } = await world([cue("c1"), ...drafts], ALL_SPEECH);
    const { worker, calls } = recordingWorker();
    const r = await shortenCue({ repo, worker, now: NOW, cap: 5 }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(calls).toHaveLength(0);
  });

  it("refuses a visitor, with no worker call", async () => {
    const { repo } = await world([cue("c1")], ALL_SPEECH);
    const v = await visitor(repo);
    const { worker, calls } = recordingWorker();
    const r = await shortenCue({ repo, worker, now: NOW, cap: 5 }, v, PROJECT, "c1");
    expect(r.ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("refuses when the day's cap is used up, and keeps the slot untouched", async () => {
    const { repo, owner } = await world([cue("c1")], ALL_SPEECH);
    const { worker, calls } = recordingWorker();
    const r = await shortenCue({ repo, worker, now: NOW, cap: 0 }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(calls).toHaveLength(0);
    expect(await repo.claimGenerationSlot(utcDay(NOW), 1)).toBe(true);
  });

  it("refuses a worker reply that is not a shorter draft of this cue", async () => {
    const { repo, owner } = await world([cue("c1")], ALL_SPEECH);
    const { worker } = recordingWorker(ok({ id: "x", replacesCueId: "other", status: "draft" }));
    const r = await shortenCue({ repo, worker, now: NOW, cap: 5 }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_VISION_UNAVAILABLE" } });
  });

  it("passes the worker's coded error through", async () => {
    const { repo, owner } = await world([cue("c1")], ALL_SPEECH);
    const { worker } = recordingWorker(err("E_POLLY", "Amazon Polly did not return audio."));
    const r = await shortenCue({ repo, worker, now: NOW, cap: 5 }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
  });
});

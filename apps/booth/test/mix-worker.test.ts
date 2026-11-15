// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ok } from "@ghost-narrator/core";
import type { Result, Session } from "@ghost-narrator/core";
import { acceptInvite } from "../lib/gate";
import { cueAudioKey, exportProject, mixCuesFor, mixerFromEnv, workerMixer } from "../lib/export";
import type { ObjectStorage } from "../lib/storage";
import { MemoryRepository } from "../lib/repository/memory";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import type { WorkerCaller } from "../lib/worker";

// REQ-EXP-006: the audio mix is built from the server schedule and run by the Worker with fakes.

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "e".repeat(32);
const HASH = "f".repeat(64);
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
    measuredHash: HASH,
    ...over,
  };
}

class FakeStorage implements ObjectStorage {
  async presignUpload(): Promise<string> {
    return "https://u.example.test";
  }
  async presignDownload(key: string): Promise<string> {
    return `https://dl.example.test/${key}`;
  }
  async exists(): Promise<boolean> {
    return true;
  }
  async putText(): Promise<void> {}
  async deletePrefix(): Promise<void> {}
}

async function describer(repo: MemoryRepository): Promise<Session> {
  const v = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!v.ok) throw new Error("setup");
  const a = await acceptInvite(repo, v.value.session, "code", "code");
  if (!a.ok) throw new Error("setup");
  return a.value;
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

/** A worker that records each call and answers with the reply it is given. */
function recordingWorker(reply: Result<unknown>) {
  const calls: Array<Record<string, unknown>> = [];
  const worker: WorkerCaller = {
    async call(payload) {
      calls.push(payload);
      return reply;
    },
  };
  return { worker, calls };
}

describe("mix plan (REQ-EXP-006, A-11)", () => {
  it("takes the scheduled window of each approved cue and leaves out extended cues", () => {
    const scheduled = {
      placed: [{ cueId: "c1", start: 5000, end: 5900 }],
      pauses: [{ cueId: "c2", at: 20000, duration: 2500 }],
      unplaced: [],
      reasons: {},
    };
    const r = mixCuesFor(PROJECT, [cue("c1"), cue("c2", { status: "extended" })], scheduled);
    expect(r).toEqual({
      ok: true,
      value: [
        { cueId: "c1", startMs: 5000, endMs: 5900, audioKey: cueAudioKey(PROJECT, "c1", HASH) },
      ],
    });
  });

  it("refuses an approved cue with no measured audio, with no mix call", () => {
    const measured = cue("c1");
    delete measured.measuredHash;
    const r = mixCuesFor(PROJECT, [measured], {
      placed: [{ cueId: "c1", start: 5000, end: 5900 }],
      pauses: [],
      unplaced: [],
      reasons: {},
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUDIO_UNAVAILABLE" } });
  });

  it("refuses an approved cue that is not placed", () => {
    const r = mixCuesFor(PROJECT, [cue("c1")], {
      placed: [],
      pauses: [],
      unplaced: ["c1"],
      reasons: {},
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_EXPORT_BLOCKED" } });
  });

  it("refuses when no approved cue exists", () => {
    const r = mixCuesFor(PROJECT, [cue("c1", { status: "draft" })], {
      placed: [],
      pauses: [],
      unplaced: [],
      reasons: {},
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

describe("worker mixer (REQ-EXP-006)", () => {
  const cues = [{ cueId: "c1", startMs: 5000, endMs: 5900, audioKey: "audio/x" }];

  it("sends the mix event with the plan and returns the mix key from the reply", async () => {
    const key = `projects/${PROJECT}/exports/export.mix.m4a`;
    const { worker, calls } = recordingWorker(ok({ key }));
    const r = await workerMixer(worker).mix({ projectId: PROJECT, cues });
    expect(r).toEqual({ ok: true, value: key });
    expect(calls).toEqual([{ kind: "mix", projectId: PROJECT, cues }]);
  });

  it("refuses a reply that names a key other than the project's mix key", async () => {
    const { worker } = recordingWorker(ok({ key: "projects/other/exports/export.mix.m4a" }));
    const r = await workerMixer(worker).mix({ projectId: PROJECT, cues });
    expect(r).toMatchObject({ ok: false, error: { code: "E_FFMPEG" } });
  });

  it("passes the worker's coded error through", async () => {
    const { worker } = recordingWorker({
      ok: false,
      error: { code: "E_AUDIO_UNAVAILABLE", message: "The audio for a cue is not in storage." },
    });
    const r = await workerMixer(worker).mix({ projectId: PROJECT, cues });
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUDIO_UNAVAILABLE" } });
  });

  it("is not configured when no worker is named, so the mix is refused before a slot is used", () => {
    expect(mixerFromEnv(null).configured).toBe(false);
  });
});

describe("export with the worker mixer", () => {
  it("sends the approved windows and audio keys to the worker, then links the mix", async () => {
    const { repo, owner } = await world([cue("c1")]);
    const { worker, calls } = recordingWorker(
      ok({ key: `projects/${PROJECT}/exports/export.mix.m4a` }),
    );
    const r = await exportProject(
      { repo, storage: new FakeStorage(), mixer: workerMixer(worker), cap: 5, now: NOW },
      owner,
      PROJECT,
      { includeMix: true },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.mix).toContain("export.mix.m4a");
    const sent = calls[0] as {
      cues: Array<{ cueId: string; endMs: number; startMs: number; audioKey: string }>;
    };
    expect(sent.cues).toHaveLength(1);
    expect(sent.cues[0]?.cueId).toBe("c1");
    expect(sent.cues[0]?.audioKey).toBe(cueAudioKey(PROJECT, "c1", HASH));
    expect((sent.cues[0]?.endMs ?? 0) - (sent.cues[0]?.startMs ?? 0)).toBe(900);
  });

  it("does not call the worker when a cue is unplaced, and uses no generation slot", async () => {
    const { repo, owner } = await world([cue("c1")], [{ id: "all", start: 0, end: 60_000 }]);
    const { worker, calls } = recordingWorker(ok({ key: "unused" }));
    const r = await exportProject(
      { repo, storage: new FakeStorage(), mixer: workerMixer(worker), cap: 1, now: NOW },
      owner,
      PROJECT,
      { includeMix: true },
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_EXPORT_BLOCKED" } });
    expect(calls).toHaveLength(0);
  });
});

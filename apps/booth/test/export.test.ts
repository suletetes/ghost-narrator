// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { describe, expect, it } from "vitest";
import { acceptInvite, utcDay } from "../lib/gate";
import { cueAudioKey, cueAudioUrl, exportProject, unavailableMixer } from "../lib/export";
import type { AudioMixer } from "../lib/export";
import { flagCue } from "../lib/flags";
import { exportSchema, flagSchema } from "../lib/project-schemas";
import { MemoryRepository } from "../lib/repository/memory";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import type { ObjectStorage } from "../lib/storage";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "e".repeat(32);
const SHOTS = [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }];
const HASH = "f".repeat(64);

class FakeStorage implements ObjectStorage {
  readonly objects = new Map<string, string>();
  readonly presigned: string[] = [];
  constructor(private readonly present: string[] = []) {}
  async presignUpload(): Promise<string> {
    return "https://u.example.test";
  }
  async presignDownload(key: string): Promise<string> {
    this.presigned.push(key);
    return `https://dl.example.test/${key}`;
  }
  async exists(key: string): Promise<boolean> {
    return this.present.includes(key) || this.objects.has(key);
  }
  async putText(key: string, body: string): Promise<void> {
    this.objects.set(key, body);
  }
  async deletePrefix(): Promise<void> {}
}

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

function unmeasured(): StoredCue {
  const c = cue("c1");
  delete c.measuredHash;
  return c;
}

async function describer(repo: MemoryRepository, invite = "code"): Promise<Session> {
  const v = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!v.ok) throw new Error("setup");
  const a = await acceptInvite(repo, v.value.session, invite, invite);
  if (!a.ok) throw new Error("setup");
  return a.value;
}

async function visitor(repo: MemoryRepository): Promise<Session> {
  const v = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!v.ok) throw new Error("setup");
  return v.value.session;
}

async function world(
  options: {
    cues?: StoredCue[];
    speech?: Array<{ id: string; start: number; end: number }>;
    published?: boolean;
  } = {},
) {
  const repo = new MemoryRepository();
  const owner = await describer(repo);
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "exported",
    createdAt: "2026-11-13T10:00:00.000Z",
    ...(options.published ? {} : { ownerSessionId: owner.id }),
  });
  await repo.putTimeline(PROJECT, {
    ...EMPTY_TIMELINE,
    shots: SHOTS,
    speech: options.speech ?? [],
  });
  for (const c of options.cues ?? [cue("c1")]) await repo.putCue(PROJECT, c);
  return { repo, owner };
}

function deps(
  repo: MemoryRepository,
  storage: FakeStorage,
  mixer: AudioMixer = unavailableMixer(),
  cap = 20,
) {
  return { repo, storage, mixer, cap, now: NOW };
}

const fakeMixer: AudioMixer = {
  configured: true,
  async mix(): Promise<Result<string>> {
    return ok("exports/mix.m4a");
  },
};

describe("export (REQ-EXP-001, REQ-EXP-003, REQ-SEC-007)", () => {
  it("writes the WebVTT and sidecar and returns links, and a visitor may export without the mix", async () => {
    const { repo } = await world({ published: true });
    const storage = new FakeStorage();
    const v = await visitor(repo);
    const r = await exportProject(deps(repo, storage), v, PROJECT, { includeMix: false });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.mix).toBeNull();
    expect(storage.objects.get(`projects/${PROJECT}/exports/export.vtt`)).toContain("WEBVTT");
    expect(r.value.vtt).toContain("export.vtt");
  });

  it("refuses with E_EXPORT_BLOCKED when an approved cue has no gap to sit in", async () => {
    const { repo, owner } = await world({ speech: [{ id: "all", start: 0, end: 60_000 }] });
    const r = await exportProject(deps(repo, new FakeStorage()), owner, PROJECT, {
      includeMix: false,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_EXPORT_BLOCKED" } });
  });

  it("refuses with E_VALIDATION when nothing is approved or extended", async () => {
    const { repo, owner } = await world({ cues: [cue("c1", { status: "draft" })] });
    const r = await exportProject(deps(repo, new FakeStorage()), owner, PROJECT, {
      includeMix: false,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("refuses the mix for a visitor with E_AUTH_INVITE", async () => {
    const { repo } = await world({ published: true });
    const v = await visitor(repo);
    const r = await exportProject(deps(repo, new FakeStorage(), fakeMixer), v, PROJECT, {
      includeMix: true,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUTH_INVITE" } });
  });

  it("refuses the mix with E_CAP_EXCEEDED before mixing when the cap is used up", async () => {
    const { repo, owner } = await world();
    let mixed = 0;
    const mixer: AudioMixer = {
      configured: true,
      async mix() {
        mixed++;
        return ok("x");
      },
    };
    const r = await exportProject(deps(repo, new FakeStorage(), mixer, 0), owner, PROJECT, {
      includeMix: true,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(mixed).toBe(0);
  });

  it("does not use a generation slot when no mixer is configured", async () => {
    const { repo, owner } = await world();
    const r = await exportProject(
      deps(repo, new FakeStorage(), unavailableMixer(), 1),
      owner,
      PROJECT,
      {
        includeMix: true,
      },
    );
    expect(r).toMatchObject({ ok: false, error: { code: "E_FFMPEG" } });
    expect(await repo.claimGenerationSlot(utcDay(NOW), 1)).toBe(true);
  });

  it("returns a mix link when a worker is configured, and a coded error when it is not", async () => {
    const { repo, owner } = await world();
    const withMix = await exportProject(deps(repo, new FakeStorage(), fakeMixer), owner, PROJECT, {
      includeMix: true,
    });
    expect(withMix.ok && withMix.value.mix).toContain("exports/mix.m4a");
    const without = await exportProject(deps(repo, new FakeStorage()), owner, PROJECT, {
      includeMix: true,
    });
    expect(without).toMatchObject({ ok: false, error: { code: "E_FFMPEG" } });
  });

  it("refuses a second describer with E_NOT_FOUND", async () => {
    const { repo } = await world();
    const other = await describer(repo, "other");
    expect(
      await exportProject(deps(repo, new FakeStorage()), other, PROJECT, { includeMix: false }),
    ).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });

  it("the body schema takes includeMix only", () => {
    expect(exportSchema.safeParse({ includeMix: true }).success).toBe(true);
    expect(exportSchema.safeParse({ includeMix: "yes" }).success).toBe(false);
    expect(exportSchema.safeParse({ includeMix: false, extra: 1 }).success).toBe(false);
  });
});

describe("cue audio link (REQ-STU-010, REQ-SEC-006)", () => {
  it("returns a 300 second link for the object whose key matches the cue's measured hash", async () => {
    const { repo, owner } = await world();
    const key = cueAudioKey(PROJECT, "c1", HASH);
    expect(key).toBe(`audio/${PROJECT}/c1/${HASH}.mp3`);
    const r = await cueAudioUrl({ repo, storage: new FakeStorage([key]) }, owner, PROJECT, "c1");
    expect(r).toEqual({
      ok: true,
      value: { url: expect.stringContaining(key), expiresInSeconds: 300 },
    });
  });

  it("returns E_AUDIO_UNAVAILABLE (503) when the object is missing", async () => {
    const { repo, owner } = await world();
    const r = await cueAudioUrl({ repo, storage: new FakeStorage() }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUDIO_UNAVAILABLE" } });
  });

  it("returns E_AUDIO_UNAVAILABLE when the cue has no measurement", async () => {
    const { repo, owner } = await world({ cues: [unmeasured()] });
    const r = await cueAudioUrl({ repo, storage: new FakeStorage() }, owner, PROJECT, "c1");
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUDIO_UNAVAILABLE" } });
  });
});

describe("flag a cue (N-02, REQ-STU-011)", () => {
  it("lets a visitor flag a published project with 201-style success", async () => {
    const { repo } = await world({ published: true });
    const v = await visitor(repo);
    const r = await flagCue({ repo, now: NOW }, v, PROJECT, "c1", "k1");
    expect(r.ok && r.value.decision.action).toBe("flag");
  });

  it("refuses a visitor on an owned project and any non-owner describer with E_NOT_FOUND", async () => {
    const { repo } = await world();
    const v = await visitor(repo);
    expect(await flagCue({ repo, now: NOW }, v, PROJECT, "c1", "k")).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
    const other = await describer(repo, "other");
    expect(await flagCue({ repo, now: NOW }, other, PROJECT, "c1", "k")).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });

  it("writes one flag record, leaves the cue status alone, and returns the first flag for a repeated key", async () => {
    const { repo, owner } = await world();
    const first = await flagCue(
      { repo, now: NOW, newId: () => "flag-1" },
      owner,
      PROJECT,
      "c1",
      "same",
    );
    const again = await flagCue(
      { repo, now: NOW, newId: () => "flag-2" },
      owner,
      PROJECT,
      "c1",
      "same",
    );
    expect(again).toEqual(first);
    expect(await repo.listFlags(PROJECT)).toHaveLength(1);
    expect(await repo.listFlags(PROJECT)).toEqual([
      expect.objectContaining({ cueId: "c1", from: "approved", to: "approved" }),
    ]);
    expect((await repo.listCues(PROJECT))[0]?.status).toBe("approved");
  });

  it("the flag body takes an idempotency key only", () => {
    expect(flagSchema.safeParse({ idempotencyKey: "k" }).success).toBe(true);
    expect(flagSchema.safeParse({ idempotencyKey: "k", actor: "x" }).success).toBe(false);
  });
});

// @vitest-environment node
import { ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as exportRoute } from "../app/api/projects/[id]/export/route";
import { exportProject, exportRequestKeys, unavailableMixer } from "../lib/export";
import type { AudioMixer, ExportLinks } from "../lib/export";
import { acceptInvite } from "../lib/gate";
import { EXPORT_REQUESTS_PER_ADDRESS_MINUTE } from "../lib/export";
import { MemoryRepository } from "../lib/repository/memory";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import type { ObjectStorage } from "../lib/storage";

const NOW = new Date("2026-11-20T12:00:00.000Z");
const PROJECT = "e".repeat(32);
const HASH = "f".repeat(64);
const SHOTS = [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }];

class CountingStorage implements ObjectStorage {
  readonly objects = new Map<string, string>();
  readonly putCalls: string[] = [];
  async presignUpload(): Promise<string> {
    return "https://u.example.test";
  }
  async presignDownload(key: string): Promise<string> {
    return `https://dl.example.test/${key}`;
  }
  async exists(key: string): Promise<boolean> {
    return this.objects.has(key);
  }
  async putText(key: string, body: string): Promise<void> {
    this.putCalls.push(key);
    this.objects.set(key, body);
  }
  async deletePrefix(): Promise<void> {}
}

function cue(): StoredCue {
  return {
    id: "c1",
    shotId: "s1",
    text: "Cue c1.",
    anchor: 5000,
    duration: 900,
    status: "approved",
    confidence: 0.9,
    version: 1,
    measuredHash: HASH,
  };
}

async function world() {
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
    state: "exported",
    createdAt: "2026-11-20T10:00:00.000Z",
  });
  await repo.putTimeline(PROJECT, { ...EMPTY_TIMELINE, shots: SHOTS });
  await repo.putCue(PROJECT, cue());
  return { repo, owner: owner.value };
}

function deps(
  repo: MemoryRepository,
  storage: CountingStorage,
  mixer: AudioMixer = unavailableMixer(),
  cap = 20,
) {
  return { repo, storage, mixer, cap, now: NOW };
}

describe("F13: export idempotency and no orphan writes", () => {
  it("writes the objects only after every check passes", async () => {
    const { repo, owner } = await world();
    const storage = new CountingStorage();
    const r = await exportProject(deps(repo, storage), owner, PROJECT, { includeMix: true });
    expect(r).toMatchObject({ ok: false, error: { code: "E_FFMPEG" } });
    expect(storage.putCalls).toEqual([]);
  });

  it("does not write when the daily cap refuses the mix", async () => {
    const { repo, owner } = await world();
    const storage = new CountingStorage();
    const mixer: AudioMixer = {
      configured: true,
      async mix(): Promise<Result<string>> {
        return ok("x");
      },
    };
    const r = await exportProject(deps(repo, storage, mixer, 0), owner, PROJECT, {
      includeMix: true,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(storage.putCalls).toEqual([]);
  });

  it("a retry with the same key returns the first links and does not write again", async () => {
    const { repo, owner } = await world();
    const storage = new CountingStorage();
    const first = await exportProject(deps(repo, storage), owner, PROJECT, {
      includeMix: false,
      idempotencyKey: "retry-1",
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(storage.putCalls).toHaveLength(2);
    const links: ExportLinks = first.value;
    expect(links.mix).toBeNull();

    const second = await exportProject(deps(repo, storage), owner, PROJECT, {
      includeMix: false,
      idempotencyKey: "retry-1",
    });
    expect(second).toEqual(first);
    expect(storage.putCalls).toHaveLength(2);
  });

  it("different keys are independent", async () => {
    const { repo, owner } = await world();
    const storage = new CountingStorage();
    await exportProject(deps(repo, storage), owner, PROJECT, {
      includeMix: false,
      idempotencyKey: "a",
    });
    await exportProject(deps(repo, storage), owner, PROJECT, {
      includeMix: false,
      idempotencyKey: "b",
    });
    expect(storage.putCalls).toHaveLength(4);
  });

  it("a call without a key keeps writing on every request", async () => {
    const { repo, owner } = await world();
    const storage = new CountingStorage();
    await exportProject(deps(repo, storage), owner, PROJECT, { includeMix: false });
    await exportProject(deps(repo, storage), owner, PROJECT, { includeMix: false });
    expect(storage.putCalls).toHaveLength(4);
  });
});

const repoHolder = vi.hoisted(() => ({ repo: null as unknown }));
vi.mock("../lib/repository", () => ({ getRepository: () => repoHolder.repo }));

const PARAMS = { params: Promise.resolve({ id: PROJECT }) };

afterEach(() => vi.unstubAllEnvs());

describe("F14: export counts anonymous callers by address and globally", () => {
  it("names both counters and bounds them", () => {
    vi.stubEnv("VERCEL", "1");
    const keys = exportRequestKeys(
      new Request("http://localhost/", {
        headers: { "x-vercel-forwarded-for": "203.0.113.7" },
      }),
      NOW,
    );
    expect(keys).toHaveLength(2);
    expect(keys[0]?.key).toContain("203.0.113.7");
    expect(keys[0]?.limit).toBe(EXPORT_REQUESTS_PER_ADDRESS_MINUTE);
    expect(keys[1]?.key).toContain("EXPORT#all#");
  });

  it("refuses with 429 after the per-address budget, even though every request is a new session", async () => {
    repoHolder.repo = new MemoryRepository();
    vi.stubEnv("BOOTH_MOCK", "0");
    vi.stubEnv("VERCEL", "1");
    // openRoute reads storage eagerly; a non-empty value lets construction succeed without a call.
    vi.stubEnv("S3_BUCKET", "ghost-narrator-test");
    const request = () =>
      exportRoute(
        new Request("http://localhost/api/export", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-vercel-forwarded-for": "203.0.113.44",
          },
          // A valid body that fails on the missing project: the address counters are still claimed,
          // but no storage is used. The body is validated before any slot is taken (BUG-010).
          body: JSON.stringify({ includeMix: false }),
        }),
        PARAMS,
      );
    for (let i = 0; i < EXPORT_REQUESTS_PER_ADDRESS_MINUTE; i++) {
      expect((await request()).status).toBe(404);
    }
    const blocked = await request();
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
  });
});

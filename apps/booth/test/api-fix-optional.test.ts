// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { describe, expect, it, vi } from "vitest";
import { fail } from "../lib/api";
import { acceptInvite } from "../lib/gate";
import { errorResponse, failureResponse } from "../lib/http";
import { patchProject } from "../lib/project-settings";
import type { SettingsDeps } from "../lib/project-settings";
import { MemoryRepository } from "../lib/repository/memory";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import { editSpeech } from "../lib/schedule";
import { resolveSession } from "../lib/session";
import { unconfiguredMeasurer } from "../lib/cue-measure";

const NOW = new Date("2026-11-20T12:00:00.000Z");
const PROJECT = "o".repeat(32);

async function owner(repo: MemoryRepository): Promise<Session> {
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return accepted.value;
}

async function projectWorld() {
  const repo = new MemoryRepository();
  const session = await owner(repo);
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "created",
    createdAt: "2026-11-20T10:00:00.000Z",
    ownerSessionId: session.id,
  });
  return { repo, session };
}

describe("O4: every 429 carries Retry-After", () => {
  it("E_CAP_EXCEEDED and E_RATE_LIMITED both get the shared value", () => {
    for (const code of ["E_CAP_EXCEEDED", "E_RATE_LIMITED"] as const) {
      const res = errorResponse(code, "limited", "c1");
      expect(res.status).toBe(429);
      expect(res.headers.get("retry-after")).toBe("60");
    }
  });

  it("a non-429 error has no Retry-After", () => {
    expect(errorResponse("E_NOT_FOUND", "missing", "c1").headers.has("retry-after")).toBe(false);
  });
});

describe("O5: Result failures log their correlation id", () => {
  it("failureResponse logs the id and code, never the message", () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = failureResponse(
      { error: { code: "E_CAP_EXCEEDED", message: "secret detail" } },
      "corr-42",
    );
    expect(res.status).toBe(429);
    expect(log).toHaveBeenCalledWith("result failure corr-42: E_CAP_EXCEEDED");
    expect(String(log.mock.calls[0]?.[0])).not.toContain("secret");
    log.mockRestore();
  });

  it("fail() from api.ts uses the same logging path", () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    fail({ error: { code: "E_RATE_LIMITED", message: "nope" } }, "corr-7");
    expect(log).toHaveBeenCalledWith("result failure corr-7: E_RATE_LIMITED");
    log.mockRestore();
  });
});

describe("O3: validation happens before a write slot is claimed", () => {
  it("an invalid voice does not spend the PATCH write quota", async () => {
    const { repo, session } = await projectWorld();
    const claim = vi.spyOn(repo, "claimCounter");
    const deps: SettingsDeps = {
      repo,
      measurer: unconfiguredMeasurer(),
      voiceIds: ["Joanna"],
      cap: 20,
      now: NOW,
    };
    const r = await patchProject(deps, session, PROJECT, { voiceId: "Nobody" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(claim).not.toHaveBeenCalled();
  });

  it("an oversized speech edit does not spend the write quota", async () => {
    const { repo, session } = await projectWorld();
    await repo.putTimeline(PROJECT, EMPTY_TIMELINE);
    const claim = vi.spyOn(repo, "claimCounter");
    const spans = Array.from({ length: 501 }, (_, i) => ({
      id: `s${i}`,
      start: i * 100,
      end: i * 100 + 50,
    }));
    const r = await editSpeech({ repo, now: NOW, newId: () => "x" }, session, PROJECT, {
      version: 0,
      spans,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(claim).not.toHaveBeenCalled();
  });
});

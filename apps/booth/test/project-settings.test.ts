// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { err, ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker";
import type { MeasureOutput } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import { unconfiguredMeasurer } from "../lib/cue-measure";
import type { BoothCueMeasurer } from "../lib/cue-measure";
import { acceptInvite, utcDay } from "../lib/gate";
import { REMEASURE_MAX_CUES } from "../lib/limits";
import { patchProject } from "../lib/project-settings";
import { patchProjectSchema } from "../lib/project-schemas";
import { MemoryRepository } from "../lib/repository/memory";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "c".repeat(32);
const VOICES = ["Joanna", "Matthew"];

class SpyMeasurer implements BoothCueMeasurer {
  readonly configured = true;
  readonly calls: Array<{ cueId: string; voiceId: string; rate: number }> = [];
  constructor(private readonly fail = false) {}
  async measureAndRender(input: {
    projectId: string;
    cueId: string;
    text: string;
    voiceId: string;
    rate: number;
  }): Promise<Result<MeasureOutput>> {
    this.calls.push({ cueId: input.cueId, voiceId: input.voiceId, rate: input.rate });
    if (this.fail) return err("E_POLLY", "down");
    return ok({
      durationMs: 2000,
      key: `audio/${input.projectId}/${input.cueId}/x.mp3`,
      measuredHash: hashMeasurement(input.text, input.voiceId, input.rate),
    });
  }
}

function cue(id: string): StoredCue {
  return {
    id,
    shotId: "s1",
    text: `Cue ${id}.`,
    anchor: 1000,
    duration: 900,
    status: "draft",
    confidence: 0.9,
    version: 1,
  };
}

async function world(cues: StoredCue[]) {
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
    voiceId: "Joanna",
    speakingRate: 1,
  });
  for (const c of cues) await repo.putCue(PROJECT, c);
  return { repo, owner: owner.value, visitor: visitor.value.session };
}

function deps(repo: MemoryRepository, measurer: BoothCueMeasurer, cap = 20) {
  return { repo, measurer, voiceIds: VOICES, cap, now: NOW };
}

describe("PATCH project settings (REQ-STU-012, A-12)", () => {
  it("AC-STU-9: re-measures every cue with the new voice and stores the new hashes and durations", async () => {
    const { repo, owner } = await world([cue("c1"), cue("c2")]);
    const measurer = new SpyMeasurer();
    const r = await patchProject(deps(repo, measurer), owner, PROJECT, { voiceId: "Matthew" });
    expect(r.ok).toBe(true);
    expect(measurer.calls.map((c) => c.voiceId)).toEqual(["Matthew", "Matthew"]);
    const cues = await repo.listCues(PROJECT);
    expect(cues.every((c) => c.version === 2)).toBe(true);
    expect(cues[0]?.measuredHash).toBe(hashMeasurement("Cue c1.", "Matthew", 1));
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Matthew");
  });

  it("BUG-006: concurrent identical settings PATCHes share one paid re-measure", async () => {
    const { repo, owner } = await world([cue("c1"), cue("c2")]);
    const measurer = new SpyMeasurer();
    const d = deps(repo, measurer);
    const [a, b] = await Promise.all([
      patchProject(d, owner, PROJECT, { voiceId: "Matthew" }),
      patchProject(d, owner, PROJECT, { voiceId: "Matthew" }),
    ]);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    // One call per cue, not one per request: the loser replays the winner's result.
    expect(measurer.calls.map((c) => c.cueId)).toEqual(["c1", "c2"]);
    expect(b).toEqual(a);
  });

  it("AC-STU-9: re-measures for a new rate and leaves the cast alone when only the cast changes", async () => {
    const { repo, owner } = await world([cue("c1")]);
    const measurer = new SpyMeasurer();
    await patchProject(deps(repo, measurer), owner, PROJECT, { cast: ["Ada", "Grace"] });
    expect(measurer.calls).toEqual([]);
    expect((await repo.getProject(PROJECT))?.cast).toEqual(["Ada", "Grace"]);
    await patchProject(deps(repo, measurer), owner, PROJECT, { speakingRate: 1.5 });
    expect(measurer.calls).toEqual([{ cueId: "c1", voiceId: "Joanna", rate: 1.5 }]);
  });

  it("saves nothing when a cue changes while the voice is measured (REQ-STU-027)", async () => {
    const { repo, owner } = await world([cue("c1")]);
    const racing: BoothCueMeasurer = {
      configured: true,
      async measureAndRender(input) {
        await repo.writeCues(PROJECT, [
          { cue: { ...cue("c1"), status: "rejected", version: 2 }, expectedVersion: 1 },
        ]);
        return ok({
          durationMs: 2000,
          key: `audio/${input.projectId}/${input.cueId}/x.mp3`,
          measuredHash: hashMeasurement(input.text, input.voiceId, input.rate),
        });
      },
    };
    const r = await patchProject(deps(repo, racing), owner, PROJECT, { voiceId: "Matthew" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VERSION_CONFLICT" } });
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Joanna");
  });

  it("keeps a project field the worker saves after the Booth read the project (V-4)", async () => {
    const { repo, owner } = await world([]);
    const listCues = repo.listCues.bind(repo);
    let workerSaved = false;
    repo.listCues = async (projectId) => {
      if (!workerSaved) {
        workerSaved = true;
        const stored = await repo.getProject(PROJECT);
        if (stored) await repo.putProject({ ...stored, durationMs: 61_000 });
      }
      return listCues(projectId);
    };
    const r = await patchProject(deps(repo, new SpyMeasurer()), owner, PROJECT, {
      voiceId: "Matthew",
    });
    expect(r.ok).toBe(true);
    expect(await repo.getProject(PROJECT)).toMatchObject({
      voiceId: "Matthew",
      durationMs: 61_000,
    });
  });

  it("refuses a voice outside POLLY_VOICE_IDS and a rate outside 0.5 to 2.0 before measuring", async () => {
    const { repo, owner } = await world([cue("c1")]);
    const measurer = new SpyMeasurer();
    expect(
      await patchProject(deps(repo, measurer), owner, PROJECT, { voiceId: "Nobody" }),
    ).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
    expect(
      await patchProject(deps(repo, measurer), owner, PROJECT, { speakingRate: 2.5 }),
    ).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
    expect(measurer.calls).toEqual([]);
  });

  it("refuses with E_CAP_EXCEEDED before measuring when the daily cap is used up", async () => {
    const { repo, owner } = await world([cue("c1")]);
    const measurer = new SpyMeasurer();
    const r = await patchProject(deps(repo, measurer, 0), owner, PROJECT, { voiceId: "Matthew" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(measurer.calls).toEqual([]);
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Joanna");
  });

  it("refuses a voice change with E_POLLY and keeps the generation slot when no measurer is configured", async () => {
    const { repo, owner } = await world([cue("c1")]);
    const r = await patchProject(deps(repo, unconfiguredMeasurer(), 1), owner, PROJECT, {
      voiceId: "Matthew",
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    expect(await repo.claimGenerationSlot(utcDay(NOW), 1)).toBe(true);
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Joanna");
  });

  it("writes nothing when one measurement fails", async () => {
    const { repo, owner } = await world([cue("c1"), cue("c2")]);
    const r = await patchProject(deps(repo, new SpyMeasurer(true)), owner, PROJECT, {
      voiceId: "Matthew",
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Joanna");
    expect((await repo.listCues(PROJECT)).every((c) => c.version === 1)).toBe(true);
  });

  it("re-measures a project at the REMEASURE_MAX_CUES limit of 50 cues", async () => {
    const cues = Array.from({ length: REMEASURE_MAX_CUES }, (_, i) => cue(`c${i}`));
    const { repo, owner } = await world(cues);
    const measurer = new SpyMeasurer();
    const r = await patchProject(deps(repo, measurer), owner, PROJECT, { voiceId: "Matthew" });
    expect(r.ok).toBe(true);
    expect(measurer.calls).toHaveLength(REMEASURE_MAX_CUES);
  });

  it("refuses a voice change on 51 cues before any paid call, names the limit, and keeps the slot", async () => {
    const cues = Array.from({ length: REMEASURE_MAX_CUES + 1 }, (_, i) => cue(`c${i}`));
    const { repo, owner } = await world(cues);
    const measurer = new SpyMeasurer();
    const r = await patchProject(deps(repo, measurer, 1), owner, PROJECT, { voiceId: "Matthew" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    if (r.ok) throw new Error("expected a refusal");
    expect(r.error.message).toContain(`${REMEASURE_MAX_CUES} cues`);
    expect(measurer.calls).toEqual([]);
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Joanna");
    expect((await repo.listCues(PROJECT)).every((c) => c.version === 1)).toBe(true);
    expect(await repo.claimGenerationSlot(utcDay(NOW), 1)).toBe(true);
  });

  it("refuses a rate change on 51 cues with E_VALIDATION", async () => {
    const cues = Array.from({ length: REMEASURE_MAX_CUES + 1 }, (_, i) => cue(`c${i}`));
    const { repo, owner } = await world(cues);
    const measurer = new SpyMeasurer();
    const r = await patchProject(deps(repo, measurer), owner, PROJECT, { speakingRate: 1.5 });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(measurer.calls).toEqual([]);
  });

  it("refuses a visitor with E_AUTH_INVITE and a second describer with E_NOT_FOUND", async () => {
    const { repo, visitor } = await world([]);
    expect(
      await patchProject(deps(repo, new SpyMeasurer()), visitor, PROJECT, { cast: ["Ada"] }),
    ).toMatchObject({
      ok: false,
      error: { code: "E_AUTH_INVITE" },
    });
    const other: Session = { id: "someone-else", class: "describer" };
    expect(
      await patchProject(deps(repo, new SpyMeasurer()), other, PROJECT, { cast: ["Ada"] }),
    ).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });

  it("the body schema needs at least one field and refuses unknown fields", () => {
    expect(patchProjectSchema.safeParse({}).success).toBe(false);
    expect(patchProjectSchema.safeParse({ speakingRate: 1 }).success).toBe(true);
    expect(patchProjectSchema.safeParse({ speakingRate: 0.4 }).success).toBe(false);
    expect(patchProjectSchema.safeParse({ speakingRate: 1, owner: "x" }).success).toBe(false);
  });
});

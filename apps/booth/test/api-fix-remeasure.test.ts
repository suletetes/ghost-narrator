// @vitest-environment node
import { ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker";
import type { MeasureOutput } from "@ghost-narrator/worker";
import { describe, expect, it } from "vitest";
import type { BoothCueMeasurer } from "../lib/cue-measure";
import { acceptInvite } from "../lib/gate";
import { REMEASURE_WALL_CLOCK_BUDGET_MS } from "../lib/limits";
import { patchProject } from "../lib/project-settings";
import type { SettingsDeps } from "../lib/project-settings";
import { MemoryRepository } from "../lib/repository/memory";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";

const NOW = new Date("2026-11-20T12:00:00.000Z");
const PROJECT = "c".repeat(32);
const VOICES = ["Joanna", "Matthew"];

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

async function world(count: number) {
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
    createdAt: "2026-11-20T10:00:00.000Z",
    ownerSessionId: owner.value.id,
    voiceId: "Joanna",
    speakingRate: 1,
  });
  const cues = Array.from({ length: count }, (_, i) => cue(`c${i}`));
  for (const c of cues) await repo.putCue(PROJECT, c);
  return { repo, owner: owner.value, cues };
}

/** A measurer that advances a shared clock by 100 ms per paid call. */
function clockMeasurer(clock: { ticks: number }): BoothCueMeasurer {
  return {
    configured: true,
    async measureAndRender(input): Promise<Result<MeasureOutput>> {
      clock.ticks += 100;
      return ok({
        durationMs: 2000,
        key: `audio/${input.projectId}/${input.cueId}/x.mp3`,
        measuredHash: hashMeasurement(input.text, input.voiceId, input.rate),
      });
    },
  };
}

function deps(
  repo: MemoryRepository,
  measurer: BoothCueMeasurer,
  extra: Partial<SettingsDeps> = {},
) {
  return { repo, measurer, voiceIds: VOICES, cap: 20, now: NOW, ...extra };
}

describe("F10: bounded re-measure keeps paid work", () => {
  it("the default budget is below the 300 s route limit", () => {
    expect(REMEASURE_WALL_CLOCK_BUDGET_MS).toBeLessThan(300_000);
    expect(REMEASURE_WALL_CLOCK_BUDGET_MS).toBeGreaterThan(0);
  });

  it("finishes every cue and saves the settings when the clock stays within budget", async () => {
    const { repo, owner } = await world(3);
    const clock = { ticks: 0 };
    const r = await patchProject(
      deps(repo, clockMeasurer(clock), { clock: () => clock.ticks, remeasureBudgetMs: 1000 }),
      owner,
      PROJECT,
      { voiceId: "Matthew" },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.partial).toBeUndefined();
    expect((await repo.listCues(PROJECT)).every((c) => c.version === 2)).toBe(true);
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Matthew");
  });

  it("stops at the budget, persists the calls already paid for, and leaves settings unchanged", async () => {
    const { repo, owner } = await world(3);
    const clock = { ticks: 0 };
    const r = await patchProject(
      deps(repo, clockMeasurer(clock), { clock: () => clock.ticks, remeasureBudgetMs: 100 }),
      owner,
      PROJECT,
      { voiceId: "Matthew" },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.partial).toBe(true);
    expect(r.value.remeasured).toBe(1);
    expect(r.value.total).toBe(3);
    const cues = await repo.listCues(PROJECT);
    expect(cues.map((c) => c.version)).toEqual([2, 1, 1]);
    expect(cues[0]?.measuredHash).toBe(hashMeasurement("Cue c0.", "Matthew", 1));
    // The settings are only saved on a full pass, so the same PATCH can resume the rest.
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Joanna");
  });

  it("resumes a partial pass without paying for cues already measured", async () => {
    const { repo, owner } = await world(3);
    const clock = { ticks: 0 };
    const first = deps(repo, clockMeasurer(clock), {
      clock: () => clock.ticks,
      remeasureBudgetMs: 100,
    });
    expect((await patchProject(first, owner, PROJECT, { voiceId: "Matthew" })).ok).toBe(true);

    clock.ticks = 0;
    let paid = 0;
    const measurer: BoothCueMeasurer = {
      configured: true,
      async measureAndRender(input) {
        paid++;
        clock.ticks += 100;
        return ok({
          durationMs: 2000,
          key: `audio/${input.projectId}/${input.cueId}/x.mp3`,
          measuredHash: hashMeasurement(input.text, input.voiceId, input.rate),
        });
      },
    };
    const second = await patchProject(
      deps(repo, measurer, { clock: () => clock.ticks, remeasureBudgetMs: 1000 }),
      owner,
      PROJECT,
      { voiceId: "Matthew" },
    );
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.partial).toBeUndefined();
    // c0 already had the target hash, so only c1 and c2 were paid for again.
    expect(paid).toBe(2);
    expect((await repo.listCues(PROJECT)).every((c) => c.version === 2)).toBe(true);
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Matthew");
  });

  it("does not spend a paid call on a cue already rendered for the target settings", async () => {
    const { repo, owner } = await world(1);
    await repo.writeCues(PROJECT, [
      {
        cue: {
          ...cue("c0"),
          version: 2,
          measuredHash: hashMeasurement("Cue c0.", "Matthew", 1),
        },
        expectedVersion: 1,
      },
    ]);
    let paid = 0;
    const measurer: BoothCueMeasurer = {
      configured: true,
      async measureAndRender(input) {
        paid++;
        return ok({
          durationMs: 2000,
          key: `audio/${input.projectId}/${input.cueId}/x.mp3`,
          measuredHash: hashMeasurement(input.text, input.voiceId, input.rate),
        });
      },
    };
    const r = await patchProject(deps(repo, measurer), owner, PROJECT, { voiceId: "Matthew" });
    expect(r.ok).toBe(true);
    expect(paid).toBe(0);
    expect((await repo.getProject(PROJECT))?.voiceId).toBe("Matthew");
  });
});

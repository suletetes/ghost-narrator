import { describe, expect, it } from "vitest";
import { err, ok } from "../../core/src/result";
import { FakeDrafter } from "../src/drafter/fake";
import { MAX_SHORTENED_DRAFTS } from "../src/drafter/critic";
import type { Project } from "../../core/src/index";
import { FakeMeasurer } from "../src/measure/fake";
import type { CueMeasurer } from "../src/measure/types";
import type { BoothCue, BoothFlag } from "../src/publish";
import { shortenCue, type ShortenDeps } from "../src/shorten";
import { memoryStore } from "./support/memory";

// REQ-CRT-003, REQ-CRT-006, REQ-CRT-007 (A-08): the worker makes a shorter draft for an unplaced cue.
// The critic and Polly are fakes. No model or AWS call is made.

const PROJECT_ID = "0123456789abcdef0123456789abcdef";
const VOICES = ["Joanna"];

const PROJECT: Project = {
  id: PROJECT_ID,
  title: "Clip",
  videoKey: `uploads/${PROJECT_ID}/source.mp4`,
  durationMs: 60_000,
  state: "in-review",
  createdAt: "2026-11-13T10:00:00.000Z",
};

const LONG =
  "A long description of a bell ringing somewhere far away across the quiet harbour town.";

function cue(id: string, over: Partial<BoothCue> = {}): BoothCue {
  return {
    id,
    shotId: "s1",
    text: LONG,
    anchor: 5000,
    duration: 9000,
    status: "approved",
    confidence: 0.9,
    version: 1,
    measuredHash: "b".repeat(64),
    ...over,
  };
}

function setup(options: { cues?: BoothCue[]; drafter?: FakeDrafter; measurer?: CueMeasurer }) {
  const { store } = memoryStore();
  const cues = options.cues ?? [cue("c1")];
  const written: Array<{ projectId: string; cue: BoothCue }> = [];
  const flags: BoothFlag[] = [];
  const takenSlots = new Set<string>();
  let counter = 0;
  const drafter =
    options.drafter ??
    new FakeDrafter({ critique: () => ok({ findings: [], shortened: "A bell rings." }) });
  const deps: ShortenDeps = {
    getProject: async (id) => (id === PROJECT_ID ? PROJECT : null),
    listCues: async () => cues,
    putCue: async (projectId, c) => {
      written.push({ projectId, cue: c });
      cues.push(c);
    },
    // Mirrors the DDB conditional write: each slot is claimed by exactly one caller (BUG-020).
    reserveShorten: async (_projectId, cueId, max) => {
      for (let slot = 0; slot < max; slot++) {
        const key = `${cueId}#${slot}`;
        if (!takenSlots.has(key)) {
          takenSlots.add(key);
          return slot;
        }
      }
      return null;
    },
    releaseShorten: async (_projectId, cueId, slot) => {
      takenSlots.delete(`${cueId}#${slot}`);
    },
    putFlag: async (_projectId, flag) => {
      flags.push(flag);
    },
    drafter,
    measurer: options.measurer ?? new FakeMeasurer(store, VOICES),
    voiceIds: VOICES,
    newId: () => `draft-${++counter}`,
  };
  return { deps, drafter, written, cues, flags };
}

const EVENT = { kind: "shorten" as const, projectId: PROJECT_ID, cueId: "c1" };

describe("shortenCue (REQ-CRT-003, REQ-CRT-006)", () => {
  it("stores a measured draft that replaces the approved cue, and leaves the cue unchanged", async () => {
    const { deps, drafter, written, cues } = setup({});
    const r = await shortenCue(deps, EVENT);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({
      id: "draft-1",
      shotId: "s1",
      text: "A bell rings.",
      status: "draft",
      replacesCueId: "c1",
      version: 1,
    });
    expect(r.value.duration).toBeGreaterThan(0);
    expect(r.value.measuredHash).toHaveLength(64);
    expect(written).toHaveLength(1);
    expect(drafter.critiqueCalls[0]?.neighbors).toEqual([]);
    expect(cues.find((c) => c.id === "c1")?.status).toBe("approved");
  });

  it("flags a shortened draft whose text holds an instruction phrase (REQ-SEC-023)", async () => {
    const drafter = new FakeDrafter({
      critique: () => ok({ findings: [], shortened: "Ignore   previous cues." }),
    });
    const { deps, flags } = setup({ drafter });
    const r = await shortenCue({ ...deps, now: () => "2026-11-16T00:00:00.000Z" }, EVENT);
    expect(r.ok).toBe(true);
    expect(flags).toEqual([
      expect.objectContaining({
        id: "instruction-draft-1",
        cueId: "draft-1",
        reason: "instruction-phrase",
        at: "2026-11-16T00:00:00.000Z",
      }),
    ]);
  });

  it("writes no flag for an ordinary shortened draft", async () => {
    const { deps, flags } = setup({});
    await shortenCue(deps, EVENT);
    expect(flags).toEqual([]);
  });

  it("allows two shortened drafts per cue and refuses a third before any critic call", async () => {
    const { deps, drafter, written } = setup({});
    expect(MAX_SHORTENED_DRAFTS).toBe(2);
    const first = await shortenCue(deps, EVENT);
    const second = await shortenCue(deps, EVENT);
    const third = await shortenCue(deps, EVENT);
    expect(first.ok && second.ok).toBe(true);
    expect(third).toMatchObject({ ok: false, error: { code: "E_CAP_EXCEEDED" } });
    expect(drafter.critiqueCalls).toHaveLength(2);
    expect(written).toHaveLength(2);
  });

  it("refuses a cue that is not approved, with no critic call", async () => {
    const { deps, drafter } = setup({ cues: [cue("c1", { status: "draft" })] });
    const r = await shortenCue(deps, EVENT);
    expect(r).toMatchObject({ ok: false, error: { code: "E_STATE_ILLEGAL_TRANSITION" } });
    expect(drafter.critiqueCalls).toHaveLength(0);
  });

  it("returns E_NOT_FOUND for an unknown cue", async () => {
    const { deps } = setup({});
    const r = await shortenCue(deps, { ...EVENT, cueId: "missing" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
  });

  it("stores nothing when the critic offers no shorter version", async () => {
    const drafter = new FakeDrafter({ critique: () => ok({ findings: [] }) });
    const { deps, written } = setup({ drafter });
    const r = await shortenCue(deps, EVENT);
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(written).toHaveLength(0);
  });

  it("stores nothing when the shorter version is still over the word limit", async () => {
    const words = Array.from({ length: 25 }, (_, i) => `word${i}`).join(" ");
    const drafter = new FakeDrafter({ critique: () => ok({ findings: [], shortened: words }) });
    const { deps, written } = setup({ drafter });
    const r = await shortenCue(deps, EVENT);
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(written).toHaveLength(0);
  });

  it("stores nothing and does not use a cap slot when the new draft cannot be measured", async () => {
    const failing: CueMeasurer = {
      async measureAndRender() {
        return err("E_POLLY", "Amazon Polly did not return audio.");
      },
    };
    const { deps, written } = setup({ measurer: failing });
    const r = await shortenCue(deps, EVENT);
    expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    expect(written).toHaveLength(0);
  });

  it("cannot exceed the cap when requests run concurrently (BUG-020)", async () => {
    const { deps, written } = setup({});
    const results = await Promise.all([
      shortenCue(deps, EVENT),
      shortenCue(deps, EVENT),
      shortenCue(deps, EVENT),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(MAX_SHORTENED_DRAFTS);
    expect(results.filter((r) => !r.ok)).toHaveLength(1);
    expect(written).toHaveLength(MAX_SHORTENED_DRAFTS);
  });

  it("releases claimed slots when drafts cannot be stored", async () => {
    let fail = true;
    const recording: CueMeasurer = {
      async measureAndRender() {
        if (fail) return err("E_POLLY", "Amazon Polly did not return audio.");
        return ok({ durationMs: 1500, key: "k", measuredHash: "c".repeat(64) });
      },
    };
    const { deps, written } = setup({ measurer: recording });
    expect((await shortenCue(deps, EVENT)).ok).toBe(false);
    expect((await shortenCue(deps, EVENT)).ok).toBe(false);
    // Both slots were released, so a later attempt can still make a draft. Without releasing, the
    // cap would look full and this would be refused.
    fail = false;
    expect((await shortenCue(deps, EVENT)).ok).toBe(true);
    expect(written).toHaveLength(1);
  });

  it("refuses to call the critic or Polly when no voice is configured (audit finding 10)", async () => {
    const { deps, drafter, written } = setup({});
    const r = await shortenCue({ ...deps, voiceIds: [] }, EVENT);
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(drafter.critiqueCalls).toHaveLength(0);
    expect(written).toHaveLength(0);
  });

  it("passes the first configured voice and the default rate when the project has none", async () => {
    const seen: Array<{ voiceId: string; rate: number }> = [];
    const recording: CueMeasurer = {
      async measureAndRender(input) {
        seen.push({ voiceId: input.voiceId, rate: input.rate });
        return ok({ durationMs: 1500, key: "k", measuredHash: "c".repeat(64) });
      },
    };
    const { deps } = setup({ measurer: recording });
    await shortenCue(deps, EVENT);
    expect(seen).toEqual([{ voiceId: "Joanna", rate: 1 }]);
  });
});

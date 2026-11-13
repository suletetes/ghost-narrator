import { describe, expect, it } from "vitest";
import { hashMeasurement } from "../src/measure/hash";
import type { Cue, Decision, Project, Session } from "../../core/src/index";
import { handleTransition } from "../src/transition";
import type { ProjectRepository, TransitionRequest } from "../src/transition";

const project: Project = {
  id: "p1",
  title: "t",
  videoKey: "k",
  durationMs: 60000,
  state: "in-review",
  createdAt: "2026-01-01T00:00:00Z",
  ownerSessionId: "sess-a",
  voiceId: "Joanna",
  speakingRate: 1,
};
const published: Project = { ...project, id: "pub" };
delete published.ownerSessionId;

const owner: Session = { id: "sess-a", class: "describer" };
const other: Session = { id: "sess-b", class: "describer" };
const visitor: Session = { id: "sess-a", class: "visitor" };

function cue(id: string, status: Cue["status"], over: Partial<Cue> = {}): Cue {
  return {
    id,
    shotId: `shot-${id}`,
    text: "A door opens.",
    anchor: 1000,
    duration: 1500,
    status,
    confidence: 0.9,
    measuredHash: hashMeasurement("A door opens.", "Joanna", 1),
    ...over,
  };
}

function setup(cues: Cue[]) {
  const store = new Map(cues.map((c) => [c.id, c]));
  const decisions: Decision[] = [];
  const writes: string[] = [];
  const repo: ProjectRepository = {
    getProject: async (id) =>
      id === project.id ? project : id === published.id ? published : null,
    listCues: async () => [...store.values()],
    putCue: async (c) => {
      writes.push(c.id);
      store.set(c.id, c);
    },
    appendDecision: async (d) => {
      decisions.push(d);
    },
  };
  let n = 0;
  const deps = { repo, now: () => "2026-02-02T00:00:00Z", newId: () => `id${++n}` };
  return { store, decisions, writes, deps };
}

const req = (over: Partial<TransitionRequest>): TransitionRequest => ({
  session: owner,
  projectId: "p1",
  cueId: "c1",
  action: "approve",
  ...over,
});

describe("handleTransition", () => {
  it("approves a measured draft for the owning describer and writes the cue and one decision", async () => {
    const { deps, store, decisions } = setup([cue("c1", "draft")]);
    const r = await handleTransition(deps, req({}));
    expect(r.ok).toBe(true);
    expect(store.get("c1")?.status).toBe("approved");
    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toMatchObject({
      cueId: "c1",
      action: "approve",
      from: "draft",
      to: "approved",
      at: "2026-02-02T00:00:00Z",
    });
  });

  it("derives the actor from the session and ignores an actor sent by the client (REQ-SEC-017)", async () => {
    const { deps, decisions } = setup([cue("c1", "draft")]);
    const body = {
      ...req({}),
      actor: "system",
      decision: { actor: "describer:evil" },
    } as TransitionRequest;
    await handleTransition(deps, body);
    expect(decisions[0]?.actor).toMatch(/^describer:[0-9a-f]{6}$/);
    expect(decisions[0]?.actor).not.toContain("evil");
  });

  it("refuses a visitor session with E_AUTH_INVITE and writes nothing (REQ-SEC-021)", async () => {
    const { deps, writes, decisions, store } = setup([cue("c1", "draft")]);
    const r = await handleTransition(deps, req({ session: visitor }));
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUTH_INVITE" } });
    expect(writes).toEqual([]);
    expect(decisions).toEqual([]);
    expect(store.get("c1")?.status).toBe("draft");
  });

  it("returns E_NOT_FOUND to a describer who does not own the project (REQ-SEC-018)", async () => {
    const { deps, writes } = setup([cue("c1", "draft")]);
    const r = await handleTransition(deps, req({ session: other }));
    expect(r).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
    expect(writes).toEqual([]);
  });

  it("returns the same error for an unknown project as for a project owned by someone else", async () => {
    const { deps } = setup([cue("c1", "draft")]);
    const unknown = await handleTransition(deps, req({ projectId: "nope", session: other }));
    const foreign = await handleTransition(deps, req({ session: other }));
    expect(unknown).toEqual(foreign);
  });

  it("refuses to change a published project (REQ-SEC-019)", async () => {
    const { deps, writes } = setup([cue("c1", "draft")]);
    const r = await handleTransition(deps, req({ projectId: "pub" }));
    expect(r).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
    expect(writes).toEqual([]);
  });

  it("returns E_NOT_FOUND for an unknown cue", async () => {
    const { deps } = setup([cue("c1", "draft")]);
    expect(await handleTransition(deps, req({ cueId: "zzz" }))).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });

  it("blocks approval of a cue whose duration is stale after an edit (REQ-REV-014)", async () => {
    const { deps, store, writes } = setup([cue("c1", "draft", { text: "Edited line." })]);
    const r = await handleTransition(deps, req({}));
    expect(r).toMatchObject({ ok: false, error: { code: "E_MEASURE_STALE" } });
    expect(writes).toEqual([]);
    expect(store.get("c1")?.status).toBe("draft");
  });

  it("uses the project voice and rate to decide whether the measurement is current", async () => {
    const stale = cue("c1", "draft", {
      measuredHash: hashMeasurement("A door opens.", "Matthew", 1),
    });
    const { deps } = setup([stale]);
    expect(await handleTransition(deps, req({}))).toMatchObject({ ok: false });
  });

  it("rejects an unknown action as E_VALIDATION", async () => {
    const { deps } = setup([cue("c1", "draft")]);
    const r = await handleTransition(deps, req({ action: "delete" as never }));
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("records a reject note and restores a rejected cue", async () => {
    const { deps, decisions, store } = setup([cue("c1", "draft")]);
    await handleTransition(deps, req({ action: "reject", note: "wrong shot" }));
    expect(decisions[0]?.note).toBe("wrong shot");
    await handleTransition(deps, req({ action: "restore" }));
    expect(store.get("c1")?.status).toBe("draft");
    expect(decisions.map((d) => d.action)).toEqual(["reject", "restore"]);
  });

  it("approving a shorter draft rejects the cue it replaces in the same operation (REQ-REV-015)", async () => {
    const { deps, store, decisions } = setup([
      cue("old", "approved", { shotId: "shot-1" }),
      cue("new", "draft", { shotId: "shot-1", replacesCueId: "old" }),
    ]);
    const r = await handleTransition(deps, req({ cueId: "new" }));
    expect(r.ok).toBe(true);
    expect(store.get("old")?.status).toBe("rejected");
    expect(store.get("new")?.status).toBe("approved");
    expect(decisions.map((d) => [d.cueId, d.action])).toEqual([
      ["old", "reject"],
      ["new", "approve"],
    ]);
    expect(decisions[0]?.actor).toBe(decisions[1]?.actor);
  });

  it("fails with E_NOT_FOUND when the replaced cue is missing and writes nothing", async () => {
    const { deps, writes } = setup([cue("new", "draft", { replacesCueId: "gone" })]);
    const r = await handleTransition(deps, req({ cueId: "new" }));
    expect(r).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
    expect(writes).toEqual([]);
  });
});

// @vitest-environment node
import { err, ok } from "@ghost-narrator/core";
import type { Session } from "@ghost-narrator/core";
import { FakeMeasurer } from "@ghost-narrator/worker/src/measure/fake";
import type { MeasureInput, ObjectStore } from "@ghost-narrator/worker";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "../app/api/projects/[id]/route";
import { POST as postTransition } from "../app/api/projects/[id]/cues/[cueId]/transition/route";
import { acceptInvite } from "../lib/gate";
import { getRepository } from "../lib/repository";
import { EMPTY_TIMELINE } from "../lib/repository/types";
import type { StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import type { WorkerCaller } from "../lib/worker";

// The worker caller is replaced by a fake that runs the worker's FakeMeasurer. Each test sets it.
const fake = vi.hoisted(() => ({ worker: null as WorkerCaller | null }));
vi.mock("../lib/worker", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/worker")>();
  return { ...actual, workerFromEnv: () => fake.worker };
});

const VOICES = ["Joanna", "Matthew"];
const NEW_TEXT = "A new line for the cue.";
/** FakeMeasurer's length rule: at least 1000 ms, and 60 ms per character of the normalized text. */
const fakeDuration = (text: string) => Math.max(1000, text.length * 60);

let counter = 0;
/** A fresh project id per test, 32 lowercase hex characters. */
function nextProjectId(): string {
  counter += 1;
  return counter.toString(16).padStart(32, "0");
}

function memoryStore(): ObjectStore {
  const objects = new Map<string, Uint8Array>();
  return {
    async download() {
      throw new Error("not used by the measure event");
    },
    async upload() {
      throw new Error("not used by the measure event");
    },
    async getBytes(key) {
      return objects.get(key) ?? null;
    },
    async putBytes(key, body) {
      objects.set(key, body);
    },
    async exists(key) {
      return objects.has(key);
    },
  };
}

/** A worker caller that answers `measure` with the fake measurer and records each input. */
function fakeMeasureWorker(calls: MeasureInput[]): WorkerCaller {
  const measurer = new FakeMeasurer(memoryStore(), VOICES);
  return {
    async call(payload) {
      if (payload.kind !== "measure") return err("E_VISION_UNAVAILABLE", "unexpected event");
      const input = {
        projectId: payload.projectId,
        cueId: payload.cueId,
        text: payload.text,
        voiceId: payload.voiceId,
        rate: payload.rate,
      } as MeasureInput;
      calls.push(input);
      const rendered = await measurer.measureAndRender(input);
      return rendered.ok ? ok(rendered.value) : rendered;
    },
  };
}

async function describer(): Promise<{ token: string; session: Session }> {
  const repo = getRepository();
  const visitor = await resolveSession(new Request("http://localhost/"), repo, new Date());
  if (!visitor.ok || visitor.value.newToken === null) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return { token: visitor.value.newToken, session: accepted.value };
}

async function seedProject(id: string, owner: Session, cues: StoredCue[]): Promise<void> {
  const repo = getRepository();
  await repo.putProject({
    id,
    title: "Clip",
    videoKey: `projects/${id}/source`,
    durationMs: 60_000,
    state: "analyzed",
    createdAt: "2026-11-13T10:00:00.000Z",
    ownerSessionId: owner.id,
    voiceId: "Joanna",
    speakingRate: 1,
  });
  await repo.putTimeline(id, {
    ...EMPTY_TIMELINE,
    shots: [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }],
  });
  for (const c of cues) await repo.putCue(id, c);
}

function cue(id: string, text: string): StoredCue {
  return {
    id,
    shotId: "s1",
    text,
    anchor: 1000,
    duration: 900,
    status: "draft",
    confidence: 0.9,
    version: 1,
    measuredHash: hashMeasurement(text, "Joanna", 1),
  };
}

function request(path: string, token: string, body: unknown, method: string): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { cookie: `__Host-gn_session=${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function editRequest(id: string, token: string, text: string): Promise<Response> {
  return postTransition(
    request(
      `/api/projects/${id}/cues/c1/transition`,
      token,
      { action: "edit", version: 1, idempotencyKey: `edit-${id}`, text },
      "POST",
    ),
    { params: Promise.resolve({ id, cueId: "c1" }) },
  );
}

function settingsRequest(id: string, token: string, body: unknown): Promise<Response> {
  return PATCH(request(`/api/projects/${id}`, token, body, "PATCH"), {
    params: Promise.resolve({ id }),
  });
}

beforeEach(() => {
  // An empty DDB_TABLE keeps the in-memory repository the routes share. S3_BUCKET is read by openRoute
  // to build the storage adapter. No AWS call is made in these tests.
  vi.stubEnv("DDB_TABLE", "");
  vi.stubEnv("S3_BUCKET", "ghost-narrator-test");
  vi.stubEnv("POLLY_VOICE_IDS", VOICES.join(","));
});

afterEach(() => {
  fake.worker = null;
  vi.unstubAllEnvs();
});

describe("cue edit route measures the new text (REQ-STU-005, REQ-STU-027, REQ-SCH-001)", () => {
  it("stores the new text, its hash and the measured duration", async () => {
    const calls: MeasureInput[] = [];
    fake.worker = fakeMeasureWorker(calls);
    const id = nextProjectId();
    const owner = await describer();
    await seedProject(id, owner.session, [cue("c1", "A door opens.")]);

    const res = await editRequest(id, owner.token, NEW_TEXT);

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      cue: { text: string; measuredHash: string; duration: number };
    };
    expect(body.cue.text).toBe(NEW_TEXT);
    expect(body.cue.measuredHash).toBe(hashMeasurement(NEW_TEXT, "Joanna", 1));
    expect(body.cue.duration).toBe(fakeDuration(NEW_TEXT));
    const stored = (await getRepository().listCues(id))[0];
    expect(stored?.measuredHash).toBe(hashMeasurement(NEW_TEXT, "Joanna", 1));
    expect(stored?.duration).toBe(fakeDuration(NEW_TEXT));
    expect(calls).toEqual([
      { projectId: id, cueId: "c1", text: NEW_TEXT, voiceId: "Joanna", rate: 1 },
    ]);
  });

  it("refuses with E_POLLY (502) and keeps the cue when no worker is configured", async () => {
    const calls: MeasureInput[] = [];
    fake.worker = null;
    const id = nextProjectId();
    const owner = await describer();
    await seedProject(id, owner.session, [cue("c1", "A door opens.")]);

    const res = await editRequest(id, owner.token, NEW_TEXT);

    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: { code: "E_POLLY" } });
    expect(calls).toEqual([]);
    expect((await getRepository().listCues(id))[0]?.text).toBe("A door opens.");
  });
});

describe("voice and rate changes re-measure every cue (REQ-STU-012, AC-STU-9)", () => {
  it("a voice change re-measures each cue with the new voice and stores its hash and duration", async () => {
    const calls: MeasureInput[] = [];
    fake.worker = fakeMeasureWorker(calls);
    const id = nextProjectId();
    const owner = await describer();
    await seedProject(id, owner.session, [cue("c1", "A door opens."), cue("c2", "Rain starts.")]);

    const res = await settingsRequest(id, owner.token, { voiceId: "Matthew" });

    expect(res.status).toBe(200);
    const repo = getRepository();
    expect((await repo.getProject(id))?.voiceId).toBe("Matthew");
    expect(calls.map((c) => c.voiceId)).toEqual(["Matthew", "Matthew"]);
    for (const stored of await repo.listCues(id)) {
      expect(stored.measuredHash).toBe(hashMeasurement(stored.text, "Matthew", 1));
      expect(stored.duration).toBe(fakeDuration(stored.text));
    }
  });

  it("a speaking rate change re-measures each cue with the new rate", async () => {
    const calls: MeasureInput[] = [];
    fake.worker = fakeMeasureWorker(calls);
    const id = nextProjectId();
    const owner = await describer();
    await seedProject(id, owner.session, [cue("c1", "A door opens.")]);

    const res = await settingsRequest(id, owner.token, { speakingRate: 1.5 });

    expect(res.status).toBe(200);
    expect(calls).toEqual([
      { projectId: id, cueId: "c1", text: "A door opens.", voiceId: "Joanna", rate: 1.5 },
    ]);
    const stored = (await getRepository().listCues(id))[0];
    expect(stored?.measuredHash).toBe(hashMeasurement("A door opens.", "Joanna", 1.5));
  });

  it("refuses a voice change with E_POLLY (502) and keeps the voice when no worker is configured", async () => {
    fake.worker = null;
    const id = nextProjectId();
    const owner = await describer();
    await seedProject(id, owner.session, [cue("c1", "A door opens.")]);

    const res = await settingsRequest(id, owner.token, { voiceId: "Matthew" });

    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: { code: "E_POLLY" } });
    expect((await getRepository().getProject(id))?.voiceId).toBe("Joanna");
  });
});

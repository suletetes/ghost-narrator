// @vitest-environment node
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import type { Session } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker";
import { describe, expect, it, vi } from "vitest";
import { unconfiguredMeasurer } from "../lib/cue-measure";
import { acceptInvite } from "../lib/gate";
import { flagCue } from "../lib/flags";
import { DynamoRepository } from "../lib/repository/dynamo";
import { MemoryRepository } from "../lib/repository/memory";
import { EMPTY_TIMELINE, VersionConflictError } from "../lib/repository/types";
import type { IdempotencyRecord, StoredCue } from "../lib/repository/types";
import { resolveSession } from "../lib/session";
import { applyTransition } from "../lib/transition";
import type { TransitionDeps, TransitionInput } from "../lib/transition";
import { FakeDynamo } from "./support/fake-dynamo";

const NOW = new Date("2026-11-13T12:00:00.000Z");
const PROJECT = "b".repeat(32);
const VOICE = "Joanna";

function cue(id: string, over: Partial<StoredCue> = {}): StoredCue {
  const text = "A door opens.";
  return {
    id,
    shotId: "s1",
    text,
    anchor: 1000,
    duration: 900,
    status: "draft",
    confidence: 0.9,
    version: 1,
    measuredHash: hashMeasurement(text, VOICE, 1),
    ...over,
  };
}

async function describer(repo: MemoryRepository, invite = "code"): Promise<Session> {
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, invite, invite);
  if (!accepted.ok) throw new Error("setup failed");
  return accepted.value;
}

async function world() {
  const repo = new MemoryRepository();
  const owner = await describer(repo);
  await repo.putProject({
    id: PROJECT,
    title: "Clip",
    videoKey: `projects/${PROJECT}/source`,
    durationMs: 60_000,
    state: "analyzed",
    createdAt: "2026-11-13T10:00:00.000Z",
    ownerSessionId: owner.id,
    voiceId: VOICE,
    speakingRate: 1,
  });
  await repo.putTimeline(PROJECT, {
    ...EMPTY_TIMELINE,
    shots: [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }],
  });
  await repo.putCue(PROJECT, cue("c1"));
  return { repo, owner };
}

let idCounter = 0;
function deps(repo: MemoryRepository): TransitionDeps {
  return {
    repo,
    measurer: unconfiguredMeasurer(),
    voiceIds: [VOICE],
    cap: 20,
    now: NOW,
    newId: () => `decision-${++idCounter}`,
  };
}

function transitionInput(
  over: Partial<TransitionInput> & Pick<TransitionInput, "cueId" | "action">,
): TransitionInput {
  return { version: 1, idempotencyKey: `k-${over.action}`, ...over };
}

describe("O1: the atomic idempotency claim", () => {
  it("lets one memory claim win and returns the stored record to the loser", async () => {
    const repo = new MemoryRepository();
    const record: IdempotencyRecord = {
      response: { decision: "first" },
      expiresAt: "2026-11-14T12:00:00.000Z",
    };
    const [first, second] = await Promise.all([
      repo.claimIdempotency("scope", record),
      repo.claimIdempotency("scope", { ...record, response: { decision: "second" } }),
    ]);
    expect(first).toBeNull();
    expect(second).toEqual(record);
  });

  it("uses a conditional attribute_not_exists(sk) put in DynamoDB", async () => {
    const fake = new FakeDynamo();
    const repo = new DynamoRepository(fake as unknown as DynamoDBClient, "t");
    const record: IdempotencyRecord = {
      response: { ok: 1 },
      expiresAt: "2026-11-14T12:00:00.000Z",
    };
    const first = await repo.claimIdempotency("scope", record);
    expect(first).toBeNull();
    const second = await repo.claimIdempotency("scope", { ...record, response: { ok: 2 } });
    expect(second?.response).toEqual({ ok: 1 });
  });
});

describe("O1: concurrent identical flags", () => {
  it("leaves one flag and returns the same response to both callers", async () => {
    const { repo, owner } = await world();
    let n = 0;
    const [first, second] = await Promise.all([
      flagCue({ repo, now: NOW, newId: () => `flag-${++n}` }, owner, PROJECT, "c1", "same"),
      flagCue({ repo, now: NOW, newId: () => `flag-${++n}` }, owner, PROJECT, "c1", "same"),
    ]);
    expect(first.ok && second.ok).toBe(true);
    expect(first).toEqual(second);
    expect(await repo.listFlags(PROJECT)).toHaveLength(1);
  });
});

describe("O1: concurrent identical transitions", () => {
  it("leaves one decision and replays the stored result to the loser", async () => {
    const { repo, owner } = await world();
    const [first, second] = await Promise.all([
      applyTransition(
        deps(repo),
        owner,
        PROJECT,
        transitionInput({ cueId: "c1", action: "approve" }),
      ),
      applyTransition(
        deps(repo),
        owner,
        PROJECT,
        transitionInput({ cueId: "c1", action: "approve" }),
      ),
    ]);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(first).toEqual(second);
    expect(await repo.listDecisions(PROJECT)).toHaveLength(1);
    expect((await repo.listCues(PROJECT))[0]?.version).toBe(2);
  });

  it("still reports a genuine cue version conflict", async () => {
    const { repo, owner } = await world();
    const result = await applyTransition(
      deps(repo),
      owner,
      PROJECT,
      transitionInput({ cueId: "c1", action: "approve", version: 0 }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("E_VERSION_CONFLICT");
  });

  it("does not replay a success when the business write fails (BUG-005)", async () => {
    const { repo, owner } = await world();
    const input = transitionInput({ cueId: "c1", action: "approve", idempotencyKey: "flaky" });
    const commit = vi
      .spyOn(repo, "commitTransition")
      .mockRejectedValueOnce(new VersionConflictError());
    const failed = await applyTransition(deps(repo), owner, PROJECT, input);
    expect(failed.ok).toBe(false);
    expect(await repo.listDecisions(PROJECT)).toHaveLength(0);
    commit.mockRestore();

    const retry = await applyTransition(deps(repo), owner, PROJECT, input);
    expect(retry.ok).toBe(true);
    expect(await repo.listDecisions(PROJECT)).toHaveLength(1);
    expect((await repo.listCues(PROJECT))[0]?.version).toBe(2);
  });
});

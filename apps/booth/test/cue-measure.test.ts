// @vitest-environment node
import { err, ok } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import { hashMeasurement } from "@ghost-narrator/worker/src/measure/hash";
import { describe, expect, it } from "vitest";
import { measurerFromEnv, workerMeasurer } from "../lib/cue-measure";
import type { WorkerCaller } from "../lib/worker";

const PID = "d".repeat(32);
const INPUT = { projectId: PID, cueId: "c1", text: "A door opens.", voiceId: "Joanna", rate: 1 };
const HASH = hashMeasurement(INPUT.text, INPUT.voiceId, INPUT.rate);
const KEY = `audio/${PID}/c1/${HASH}.mp3`;
const ENV = { POLLY_VOICE_IDS: "Joanna,Matthew" };

/** A worker caller that records each payload and returns the given reply. */
function recordingWorker(reply: Result<unknown>): WorkerCaller & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    async call(payload) {
      calls.push(payload);
      return reply;
    },
  };
}

describe("measurer selection (REQ-SCH-001, A-12)", () => {
  it("is unconfigured, returns E_POLLY and makes no call when no worker is configured", async () => {
    const measurer = measurerFromEnv(ENV, null);
    expect(measurer.configured).toBe(false);
    expect(await measurer.measureAndRender(INPUT)).toMatchObject({
      ok: false,
      error: { code: "E_POLLY" },
    });
  });

  it("is unconfigured, returns E_POLLY and makes no call when POLLY_VOICE_IDS is missing or blank", async () => {
    const worker = recordingWorker(ok({}));
    for (const env of [{}, { POLLY_VOICE_IDS: " , " }]) {
      const measurer = measurerFromEnv(env, worker);
      expect(measurer.configured).toBe(false);
      expect(await measurer.measureAndRender(INPUT)).toMatchObject({
        ok: false,
        error: { code: "E_POLLY" },
      });
    }
    expect(worker.calls).toEqual([]);
  });

  it("uses the worker when a voice list and a worker are both configured", () => {
    expect(measurerFromEnv(ENV, recordingWorker(ok({}))).configured).toBe(true);
  });
});

describe("worker measurer reply (REQ-SCH-001)", () => {
  it("sends one measure event and returns the key, hash and duration the worker stored", async () => {
    const worker = recordingWorker(ok({ durationMs: 1380, key: KEY, measuredHash: HASH }));
    const r = await workerMeasurer(worker).measureAndRender(INPUT);
    expect(worker.calls).toEqual([
      {
        kind: "measure",
        projectId: PID,
        cueId: "c1",
        text: "A door opens.",
        voiceId: "Joanna",
        rate: 1,
      },
    ]);
    expect(r).toEqual(ok({ durationMs: 1380, key: KEY, measuredHash: HASH }));
  });

  it("refuses a reply whose key or hash is not the one for this text, voice and rate", async () => {
    const otherHash = hashMeasurement("Other text.", "Joanna", 1);
    for (const reply of [
      { durationMs: 1380, key: `audio/${PID}/c1/${otherHash}.mp3`, measuredHash: otherHash },
      { durationMs: 1380, key: KEY, measuredHash: otherHash },
      { durationMs: 1380, key: KEY },
    ]) {
      const r = await workerMeasurer(recordingWorker(ok(reply))).measureAndRender(INPUT);
      expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    }
  });

  it("refuses a duration that is not a positive whole number of milliseconds", async () => {
    for (const durationMs of [0, -5, 1.5, "1380"]) {
      const r = await workerMeasurer(
        recordingWorker(ok({ durationMs, key: KEY, measuredHash: HASH })),
      ).measureAndRender(INPUT);
      expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    }
  });

  it("passes a coded error from the worker through unchanged", async () => {
    const r = await workerMeasurer(recordingWorker(err("E_POLLY", "down"))).measureAndRender(INPUT);
    expect(r).toEqual(err("E_POLLY", "down"));
  });
});

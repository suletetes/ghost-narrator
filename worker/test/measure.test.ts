import { describe, expect, it } from "vitest";
import { err, ok } from "../../core/src/result";
import { FakeMeasurer } from "../src/measure/fake";
import { hashMeasurement } from "../src/measure/hash";
import { PollyMeasurer, ssmlFor, type SynthesizeClient } from "../src/measure/polly";
import { audioKey, RATE_DEFAULT } from "../src/measure/types";
import { memoryStore } from "./support/memory";

// REQ-SCH-001, REQ-REV-014, REQ-STU-012, REQ-SEC-010, N-04, A-12, umbrella 10.1 (Polly 30 s, two
// retries). Every Polly call is a scripted client. No network call happens here.

const VOICES = ["Joanna", "Matthew"];
const AUDIO = new Uint8Array([0x49, 0x44, 0x33]);

const INPUT = {
  projectId: "p1",
  cueId: "c1",
  text: "A door opens onto a lit hall.",
  voiceId: "Joanna",
  rate: 1,
};

type Reply = Uint8Array | null | "throw" | "hang";

function scripted(replies: Reply[]) {
  const calls: Array<{ voiceId: string; ssml: string }> = [];
  let index = 0;
  const client: SynthesizeClient = {
    synthesize(request) {
      calls.push(request);
      const position = Math.min(index, replies.length - 1);
      index++;
      const reply = replies[position] ?? null;
      if (reply === "throw") return Promise.reject(new Error("polly error"));
      if (reply === "hang") return new Promise<Uint8Array | null>(() => undefined);
      return Promise.resolve(reply);
    },
  };
  return { client, calls };
}

function measurer(
  client: SynthesizeClient,
  options: { timeoutMs?: number; durationOf?: "ok" | "fail" } = {},
) {
  const store = memoryStore();
  const m = new PollyMeasurer({
    client,
    store: store.store,
    voiceIds: VOICES,
    durationOf: async () =>
      options.durationOf === "fail" ? err("E_INGEST_UNSUPPORTED", "x") : ok(2500),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
  });
  return { m, objects: store.objects };
}

describe("PollyMeasurer result and key (N-04, REQ-SCH-001)", () => {
  it("returns the measured duration, the key and the hash, and stores the object first", async () => {
    const { client } = scripted([AUDIO]);
    const { m, objects } = measurer(client);
    const r = await m.measureAndRender(INPUT);
    const hash = hashMeasurement(INPUT.text, "Joanna", 1);
    expect(r).toEqual(ok({ durationMs: 2500, key: `audio/p1/c1/${hash}.mp3`, measuredHash: hash }));
    expect(objects.has(`audio/p1/c1/${hash}.mp3`)).toBe(true);
  });

  it("reuses stored audio for the same identity without paying for another synthesis", async () => {
    const { client, calls } = scripted([AUDIO, AUDIO]);
    const { m, objects } = measurer(client);
    const first = await m.measureAndRender(INPUT);
    const second = await m.measureAndRender(INPUT);
    expect(second).toEqual(first);
    expect(calls).toHaveLength(1);
    expect(objects.size).toBe(1);
  });

  it("synthesizes again when the stored audio is unreadable", async () => {
    const { client, calls } = scripted([AUDIO, AUDIO]);
    const { m, objects } = measurer(client);
    const first = await m.measureAndRender(INPUT);
    if (!first.ok) throw new Error("first measure failed");
    objects.delete(first.value.key);
    const second = await m.measureAndRender(INPUT);
    expect(second.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("changes the key when the text, the voice or the rate changes", () => {
    const base = audioKey("p1", "c1", hashMeasurement("A", "Joanna", 1));
    expect(audioKey("p1", "c1", hashMeasurement("B", "Joanna", 1))).not.toBe(base);
    expect(audioKey("p1", "c1", hashMeasurement("A", "Matthew", 1))).not.toBe(base);
    expect(audioKey("p1", "c1", hashMeasurement("A", "Joanna", 1.5))).not.toBe(base);
  });

  it("stores nothing and keeps the originating code when the duration cannot be read", async () => {
    const { client } = scripted([AUDIO]);
    const { m, objects } = measurer(client, { durationOf: "fail" });
    const r = await m.measureAndRender(INPUT);
    // An ffprobe failure is not a Polly failure (audit finding 8).
    expect(r).toEqual(err("E_INGEST_UNSUPPORTED", "x"));
    expect(objects.size).toBe(0);
  });

  it("returns E_AUDIO_UNAVAILABLE when the object cannot be stored", async () => {
    const { client } = scripted([AUDIO]);
    const store = memoryStore();
    store.store.putBytes = async () => {
      throw new Error("bucket down");
    };
    const m = new PollyMeasurer({
      client,
      store: store.store,
      voiceIds: VOICES,
      durationOf: async () => ok(1000),
    });
    expect(await m.measureAndRender(INPUT)).toEqual(
      err("E_AUDIO_UNAVAILABLE", "The rendered audio could not be stored."),
    );
  });
});

describe("PollyMeasurer input checks (A-12, REQ-STU-012)", () => {
  it("refuses a voice outside POLLY_VOICE_IDS without calling Polly", async () => {
    const { client, calls } = scripted([AUDIO]);
    const { m } = measurer(client);
    const r = await m.measureAndRender({ ...INPUT, voiceId: "Brian" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(calls).toHaveLength(0);
  });

  it("refuses a rate outside 0.5 to 2.0, and accepts the bounds and the default", async () => {
    const { client } = scripted([AUDIO]);
    const { m } = measurer(client);
    for (const rate of [0.4, 2.1, Number.NaN]) {
      expect(await m.measureAndRender({ ...INPUT, rate })).toMatchObject({
        ok: false,
        error: { code: "E_VALIDATION" },
      });
    }
    expect((await m.measureAndRender({ ...INPUT, rate: 0.5 })).ok).toBe(true);
    expect((await m.measureAndRender({ ...INPUT, rate: 2 })).ok).toBe(true);
    expect(RATE_DEFAULT).toBe(1);
  });

  it("refuses text that is empty after normalization", async () => {
    const { client } = scripted([AUDIO]);
    const { m } = measurer(client);
    expect(await m.measureAndRender({ ...INPUT, text: "   " })).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });

  it("builds SSML with the rate as a percentage and escapes the text", () => {
    expect(ssmlFor("A <b> & 'c'", 1.5)).toBe(
      '<speak><prosody rate="150%">A &lt;b&gt; &amp; &apos;c&apos;</prosody></speak>',
    );
  });
});

describe("PollyMeasurer retries and timeouts (umbrella 10.1, N-07)", () => {
  it("retries twice after failures and succeeds on the third call", async () => {
    const { client, calls } = scripted([null, null, AUDIO]);
    const { m } = measurer(client);
    const r = await m.measureAndRender(INPUT);
    expect(r.ok).toBe(true);
    expect(calls).toHaveLength(3);
    expect(calls[0]?.voiceId).toBe("Joanna");
  });

  it("returns E_POLLY after three failed calls", async () => {
    const { client, calls } = scripted(["throw", "throw", "throw"]);
    const { m, objects } = measurer(client);
    expect(await m.measureAndRender(INPUT)).toEqual(
      err("E_POLLY", "Amazon Polly did not return audio."),
    );
    expect(calls).toHaveLength(3);
    expect(objects.size).toBe(0);
  });

  it("returns E_POLLY when every call times out, after three attempts", async () => {
    const { client, calls } = scripted(["hang"]);
    const { m } = measurer(client, { timeoutMs: 20 });
    const r = await m.measureAndRender(INPUT);
    expect(r).toMatchObject({ ok: false, error: { code: "E_POLLY" } });
    expect(calls).toHaveLength(3);
  });
});

describe("FakeMeasurer (N-04)", () => {
  it("stores an object under the real key for every measured cue", async () => {
    const store = memoryStore();
    const fake = new FakeMeasurer(store.store, VOICES);
    const r = await fake.measureAndRender(INPUT);
    if (!r.ok) throw new Error("fake measure failed");
    expect(store.objects.has(r.value.key)).toBe(true);
    expect(r.value.durationMs).toBeGreaterThanOrEqual(1000);
    expect(fake.calls).toHaveLength(1);
  });

  it("refuses an unlisted voice like the real measurer", async () => {
    const store = memoryStore();
    const fake = new FakeMeasurer(store.store, VOICES);
    expect(await fake.measureAndRender({ ...INPUT, voiceId: "Nobody" })).toMatchObject({
      ok: false,
    });
    expect(store.objects.size).toBe(0);
  });
});

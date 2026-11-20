import { describe, expect, it } from "vitest";
import { DUCK_DB, buildMixArgs, duckGain } from "../src/ffmpeg/mix";

describe("audio mix arguments (REQ-EXP-006, A-11)", () => {
  it("gives a 12 dB reduction as a linear gain of about 0.2512", () => {
    expect(DUCK_DB).toBe(12);
    expect(duckGain(12)).toBe(0.2512);
    expect(duckGain(0)).toBe(1);
  });

  it("ducks the original audio inside each approved window and delays each cue to its start", () => {
    const r = buildMixArgs({
      sourcePath: "/work/source.mp4",
      cues: [
        { path: "/work/c1.mp3", startMs: 2000, endMs: 2900 },
        { path: "/work/c2.mp3", startMs: 5000, endMs: 6500 },
      ],
      outPath: "/work/mix.m4a",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const args = r.value;
    const filter = args[args.indexOf("-filter_complex") + 1] ?? "";
    expect(filter).toContain("volume=0.2512:enable='between(t,2.000,2.900)'");
    expect(filter).toContain("volume=0.2512:enable='between(t,5.000,6.500)'");
    expect(filter).toContain("[1:a]adelay=2000|2000[c0]");
    expect(filter).toContain("[2:a]adelay=5000|5000[c1]");
    expect(filter).toContain("amix=inputs=3");
  });

  it("uses an argument array with the source and one input per cue, and no shell string", () => {
    const r = buildMixArgs({
      sourcePath: "/work/source.mp4",
      cues: [{ path: "/work/c1.mp3", startMs: 0, endMs: 500 }],
      outPath: "/work/mix.m4a",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.filter((a) => a === "-i")).toHaveLength(2);
    expect(r.value.at(-1)).toBe("/work/mix.m4a");
  });

  it("sorts windows by start so the mix does not depend on input order", () => {
    const r = buildMixArgs({
      sourcePath: "/work/source.mp4",
      cues: [
        { path: "/work/c2.mp3", startMs: 5000, endMs: 6500 },
        { path: "/work/c1.mp3", startMs: 2000, endMs: 2900 },
      ],
      outPath: "/work/mix.m4a",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const filter = r.value[r.value.indexOf("-filter_complex") + 1] ?? "";
    expect(filter.indexOf("between(t,2.000")).toBeLessThan(filter.indexOf("between(t,5.000"));
    // The cue inputs follow the sorted order too, so their adelay indices stay aligned.
    expect(r.value.indexOf("/work/c1.mp3")).toBeLessThan(r.value.indexOf("/work/c2.mp3"));
  });

  it("refuses overlapping cue windows (BUG-018)", () => {
    expect(
      buildMixArgs({
        sourcePath: "s",
        cues: [
          { path: "a", startMs: 2000, endMs: 5000 },
          { path: "b", startMs: 4000, endMs: 6000 },
        ],
        outPath: "o",
      }),
    ).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    // Touching windows are disjoint and stay valid.
    expect(
      buildMixArgs({
        sourcePath: "s",
        cues: [
          { path: "a", startMs: 2000, endMs: 5000 },
          { path: "b", startMs: 5000, endMs: 6000 },
        ],
        outPath: "o",
      }).ok,
    ).toBe(true);
  });

  it("refuses an empty cue list and a window whose end is not after its start", () => {
    expect(buildMixArgs({ sourcePath: "s", cues: [], outPath: "o" })).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
    expect(
      buildMixArgs({
        sourcePath: "s",
        cues: [{ path: "c", startMs: 500, endMs: 500 }],
        outPath: "o",
      }),
    ).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(
      buildMixArgs({
        sourcePath: "s",
        cues: [{ path: "c", startMs: 1.5, endMs: 900 }],
        outPath: "o",
      }),
    ).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });
});

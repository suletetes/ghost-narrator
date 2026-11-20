import { describe, expect, it } from "vitest";
import {
  blackdetectArgs,
  parseBlackSpans,
  parseLumaSamples,
  titleCardCandidates,
} from "../src/ffmpeg/black";
import { parseMediaDurationMs, parseProbe, ffprobeArgs } from "../src/ffmpeg/probe";
import { parseSceneCuts, sceneArgs } from "../src/ffmpeg/scenes";
import {
  parseSilenceSpans,
  silencedetectArgs,
  speechSpansFromSilence,
} from "../src/ffmpeg/silence";

// Small original fixtures. They copy the shape of ffmpeg log lines, not any real clip.

const CFR_PROBE = JSON.stringify({
  format: { format_name: "mov,mp4,m4a,3gp,3g2,mj2", duration: "12.500000" },
  streams: [
    {
      codec_type: "video",
      codec_name: "h264",
      width: 640,
      height: 360,
      avg_frame_rate: "30000/1001",
      r_frame_rate: "30000/1001",
    },
    { codec_type: "audio", codec_name: "aac" },
  ],
});

describe("parseProbe (REQ-ING-002, REQ-ING-004, REQ-ING-008)", () => {
  it("reads duration in integer milliseconds, codecs, frame size and the frame rate fraction", () => {
    const r = parseProbe(CFR_PROBE);
    expect(r).toEqual({
      ok: true,
      value: {
        durationMs: 12500,
        container: "mov,mp4,m4a,3gp,3g2,mj2",
        videoCodec: "h264",
        audioCodec: "aac",
        width: 640,
        height: 360,
        frameRateNumerator: 30000,
        frameRateDenominator: 1001,
        frameRateVariable: false,
      },
    });
  });

  it("marks a clip whose base rate differs from the average rate as variable", () => {
    const json = JSON.stringify({
      format: { format_name: "matroska,webm", duration: "3.0" },
      streams: [
        {
          codec_type: "video",
          codec_name: "vp9",
          width: 320,
          height: 240,
          avg_frame_rate: "24/1",
          r_frame_rate: "30/1",
        },
      ],
    });
    const r = parseProbe(json);
    expect(r.ok && r.value.frameRateVariable).toBe(true);
    expect(r.ok && r.value.audioCodec).toBeNull();
  });

  it("returns E_INGEST_UNSUPPORTED when there is no video stream", () => {
    const json = JSON.stringify({
      format: { format_name: "wav", duration: "2.0" },
      streams: [{ codec_type: "audio", codec_name: "pcm_s16le" }],
    });
    expect(parseProbe(json)).toMatchObject({ ok: false, error: { code: "E_INGEST_UNSUPPORTED" } });
  });

  it("returns E_INGEST_UNSUPPORTED for text that is not ffprobe JSON", () => {
    expect(parseProbe("not json")).toMatchObject({
      ok: false,
      error: { code: "E_INGEST_UNSUPPORTED" },
    });
  });

  it("returns E_INGEST_UNSUPPORTED for a zero frame rate or a missing duration", () => {
    const zeroRate = JSON.stringify({
      format: { format_name: "mp4", duration: "1.0" },
      streams: [
        { codec_type: "video", codec_name: "h264", width: 2, height: 2, avg_frame_rate: "0/0" },
      ],
    });
    const noDuration = JSON.stringify({
      format: { format_name: "mp4" },
      streams: [
        { codec_type: "video", codec_name: "h264", width: 2, height: 2, avg_frame_rate: "25/1" },
      ],
    });
    expect(parseProbe(zeroRate)).toMatchObject({ ok: false });
    expect(parseProbe(noDuration)).toMatchObject({ ok: false });
  });

  it("builds an argument array with the input path last and no shell string", () => {
    const args = ffprobeArgs("/tmp/work/source.mp4");
    expect(args[args.length - 1]).toBe("/tmp/work/source.mp4");
    expect(args).toContain("-print_format");
  });

  it("refuses an input path that is not absolute, so it can never look like an option", () => {
    expect(() => ffprobeArgs("-filter_complex")).toThrow(RangeError);
    expect(() => sceneArgs("relative.mp4")).toThrow(RangeError);
  });
});

describe("parseMediaDurationMs (rendered audio length, REQ-SCH-001)", () => {
  it("reads the format duration of an audio file in milliseconds", () => {
    expect(parseMediaDurationMs('{"format":{"duration":"1.2345"}}')).toEqual({
      ok: true,
      value: 1235,
    });
  });

  it("returns E_INGEST_UNSUPPORTED when the duration is missing", () => {
    expect(parseMediaDurationMs('{"format":{}}')).toMatchObject({ ok: false });
  });

  it("clamps a sub-millisecond positive duration to 1 ms instead of failing (BUG-027)", () => {
    expect(parseMediaDurationMs('{"format":{"duration":"0.0004"}}')).toEqual({
      ok: true,
      value: 1,
    });
    // A truly absent/zero duration is still refused.
    expect(parseMediaDurationMs('{"format":{"duration":"0"}}')).toMatchObject({ ok: false });
  });
});

describe("scene cuts (REQ-SHT-001, A-31)", () => {
  it("uses the scene threshold 0.25 inside the select filter", () => {
    const args = sceneArgs("/tmp/work/source.mp4");
    expect(args).toContain("select='gt(scene,0.25)',showinfo");
  });

  it("reads each showinfo pts_time as integer milliseconds", () => {
    const stderr = [
      "[Parsed_showinfo_1 @ 0x1] n:   0 pts:  4000 pts_time:4         duration:  1001",
      "[Parsed_showinfo_1 @ 0x1] n:   1 pts:  9000 pts_time:9.5       duration:  1001",
      "frame=  2 fps=0.0 q=-0.0 size=N/A time=00:00:09.50",
    ].join("\n");
    expect(parseSceneCuts(stderr)).toEqual([4000, 9500]);
  });
});

describe("black spans and title-card candidates (REQ-TIT-001, A-04, N-10)", () => {
  it("passes the minimum black length to blackdetect in seconds", () => {
    const args = blackdetectArgs("/tmp/work/source.mp4", 1000);
    expect(args).toContain("blackdetect=d=1.000:pix_th=0.10");
    expect(() => blackdetectArgs("/tmp/work/source.mp4", 0)).toThrow(RangeError);
  });

  it("reads black spans and keeps a span with no end line as running to the clip end", () => {
    const stderr = [
      "[blackdetect @ 0x1] black_start:0 black_end:2.3 black_duration:2.3",
      "[blackdetect @ 0x1] black_start:10.5",
    ].join("\n");
    expect(parseBlackSpans(stderr, 12000)).toEqual([
      { start: 0, end: 2300 },
      { start: 10500, end: 12000 },
    ]);
  });

  it("merges overlapping or touching black spans so candidates stay disjoint (BUG-023)", () => {
    const stderr = [
      "black_start:0 black_end:2.5",
      "black_start:1 black_end:3", // overlaps the first
      "black_start:5 black_end:6",
      "black_start:6 black_end:7", // touches the previous
    ].join("\n");
    expect(parseBlackSpans(stderr, 10000)).toEqual([
      { start: 0, end: 3000 },
      { start: 5000, end: 7000 },
    ]);
  });

  it("reads negative and scientific-notation times from unusual logs (BUG-030)", () => {
    const stderr = ["black_start:-0.5 black_end:1e0", "black_start:2E1"].join("\n");
    expect(parseBlackSpans(stderr, 30000)).toEqual([
      { start: -500, end: 1000 },
      { start: 20000, end: 30000 },
    ]);
  });

  it("pairs each sampled frame time with its mean luma on a 0 to 1 scale", () => {
    const stderr = [
      "[Parsed_metadata_3 @ 0x1] frame:0    pts:0       pts_time:0",
      "[Parsed_metadata_3 @ 0x1] lavfi.signalstats.YAVG=16.000000",
      "[Parsed_metadata_3 @ 0x1] frame:1    pts:500     pts_time:0.5",
      "[Parsed_metadata_3 @ 0x1] lavfi.signalstats.YAVG=255.000000",
    ].join("\n");
    const samples = parseLumaSamples(stderr);
    expect(samples).toHaveLength(2);
    expect(samples[0]?.ptsMs).toBe(0);
    expect(samples[0]?.luma).toBeCloseTo(16 / 255, 6);
    expect(samples[1]?.ptsMs).toBe(500);
    expect(samples[1]?.luma).toBe(1);
  });

  it("pairs YAVG with its own pts_time when no frame line precedes it (BUG-031)", () => {
    const stderr = [
      "[Parsed_metadata_3 @ 0x1] lavfi.signalstats.YAVG=16.000000 pts_time:0",
      "[Parsed_metadata_3 @ 0x1] lavfi.signalstats.YAVG=255.000000 pts_time:0.5",
    ].join("\n");
    const samples = parseLumaSamples(stderr);
    expect(samples).toHaveLength(2);
    expect(samples[0]).toEqual({ ptsMs: 0, luma: 16 / 255 });
    expect(samples[1]).toEqual({ ptsMs: 500, luma: 1 });
  });

  it("accepts a span only when every sample inside it is at or below 0.10", () => {
    const black = [
      { start: 0, end: 2000 },
      { start: 5000, end: 7000 },
      { start: 8000, end: 8400 },
    ];
    const samples = [
      { ptsMs: 0, luma: 0.05 },
      { ptsMs: 500, luma: 0.09 },
      { ptsMs: 1000, luma: 0.1 },
      { ptsMs: 1500, luma: 0.02 },
      { ptsMs: 5000, luma: 0.04 },
      { ptsMs: 5500, luma: 0.12 },
      { ptsMs: 6000, luma: 0.03 },
      { ptsMs: 8000, luma: 0.0 },
    ];
    // The first span passes. The second has one bright sample. The third is shorter than 1000 ms.
    expect(titleCardCandidates(black, samples, 1000)).toEqual([{ start: 0, end: 2000 }]);
  });

  it("does not accept a span with no sample inside it", () => {
    expect(titleCardCandidates([{ start: 0, end: 2000 }], [], 1000)).toEqual([]);
  });
});

describe("silence and the speech map (REQ-SPC-001, REQ-SPC-002, A-05, SA-011)", () => {
  it("passes the noise floor and minimum silence in dB and seconds", () => {
    const args = silencedetectArgs("/tmp/work/source.mp4");
    expect(args).toContain("silencedetect=noise=-30dB:d=0.500");
  });

  it("reads silence start and end pairs, and a trailing start runs to the clip end", () => {
    const stderr = [
      "[silencedetect @ 0x1] silence_start: 1.5",
      "[silencedetect @ 0x1] silence_end: 3.2 | silence_duration: 1.7",
      "[silencedetect @ 0x1] silence_start: 8",
    ].join("\n");
    expect(parseSilenceSpans(stderr, 10000)).toEqual([
      { start: 1500, end: 3200 },
      { start: 8000, end: 10000 },
    ]);
  });

  it("returns speech as the complement of silence over the clip, keeping short spans", () => {
    const silences = [
      { start: 1500, end: 3200 },
      { start: 3300, end: 8000 },
    ];
    expect(speechSpansFromSilence(silences, 10000)).toEqual([
      { start: 0, end: 1500 },
      { start: 3200, end: 3300 },
      { start: 8000, end: 10000 },
    ]);
  });
});

import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { binaryAvailable, runFfmpeg } from "../src/ffmpeg/run";
import { ffprobeArgs, parseProbe } from "../src/ffmpeg/probe";

// Needs real ffmpeg and ffprobe on PATH. Without them the suite is skipped, never faked (B4).
const execFileAsync = promisify(execFile);
const hasFfmpeg = binaryAvailable("ffmpeg") && binaryAvailable("ffprobe");
const skipReason = hasFfmpeg
  ? "runs with ffmpeg and ffprobe on PATH"
  : "skipped: ffmpeg and ffprobe are not on PATH in this environment";

describe.skipIf(!hasFfmpeg)(`ffmpeg binary on a generated clip (${skipReason})`, () => {
  let dir = "";
  let clip = "";

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "gn-ffmpeg-"));
    clip = join(dir, "generated.mp4");
    // A two second test pattern with a sine tone. Generated locally, not a real film.
    await execFileAsync("ffmpeg", [
      "-hide_banner",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=duration=2:size=160x120:rate=10",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=2",
      "-shortest",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      clip,
    ]);
  });

  afterAll(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("probes the generated clip and reports a duration near two seconds (REQ-ING-002)", async () => {
    const out = await runFfmpeg({ binary: "ffprobe", args: ffprobeArgs(clip), stage: "probe" });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const probe = parseProbe(out.value.stdout);
    expect(probe.ok).toBe(true);
    if (!probe.ok) return;
    expect(probe.value.durationMs).toBeGreaterThanOrEqual(1900);
    expect(probe.value.durationMs).toBeLessThanOrEqual(2200);
    expect(probe.value.audioCodec).toBe("aac");
  });
});

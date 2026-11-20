import type { Millis } from "../../../core/src/index";
import { err, ok } from "../../../core/src/result";
import type { Result } from "../../../core/src/result";

/** Ducking of the original audio inside an approved cue window, in decibels (A-11). */
export const DUCK_DB = 12;

export interface MixCue {
  /** Local path of the rendered cue audio. */
  path: string;
  /** Scheduled start and end of the cue in the video, in milliseconds. */
  startMs: Millis;
  endMs: Millis;
}

/** Linear gain for a decibel reduction: 12 dB is about 0.2512. */
export function duckGain(db: number): number {
  return Number(Math.pow(10, -db / 20).toFixed(4));
}

/** Seconds with three decimals, the form ffmpeg filter expressions take. */
function seconds(ms: Millis): string {
  return (ms / 1000).toFixed(3);
}

/**
 * Arguments for one ffmpeg run that mixes the approved cues into the original audio (REQ-EXP-006,
 * A-11). The original audio is ducked by 12 dB inside each cue window, and each cue audio is delayed
 * to its start. The caller passes approved cues only: extended cues are not mixed (A-11).
 * The result is an argument array for a process call with no shell, so no path is put into a shell string.
 */
export function buildMixArgs(input: {
  sourcePath: string;
  cues: readonly MixCue[];
  outPath: string;
}): Result<string[]> {
  if (input.cues.length === 0) return err("E_VALIDATION", "There are no approved cues to mix.");
  for (const c of input.cues) {
    if (!Number.isInteger(c.startMs) || !Number.isInteger(c.endMs) || c.endMs <= c.startMs) {
      return err(
        "E_VALIDATION",
        "A cue window needs whole millisecond start and end, with end after start.",
      );
    }
  }
  // Sort by start and reject overlap. Ducking is a chain of volume filters; a second filter acting
  // inside an earlier window would duck the original twice, and two cues at once would be spoken
  // over each other. Sorting also makes the generated argument array independent of input order.
  const cues = [...input.cues].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  for (let i = 1; i < cues.length; i++) {
    const previous = cues[i - 1] as MixCue;
    const current = cues[i] as MixCue;
    if (current.startMs < previous.endMs) {
      return err("E_VALIDATION", "Cue windows must not overlap.");
    }
  }
  const gain = duckGain(DUCK_DB);
  // Ducking runs as a chain of volume filters. Each one acts only inside its own window, and the
  // windows are disjoint (checked above), so the chain reduces the original audio by 12 dB inside
  // every window.
  const duck: string[] = [];
  let label = "0:a";
  cues.forEach((c, i) => {
    const next = `d${i}`;
    const prefix = duck.length === 0 ? "" : ";";
    duck.push(
      `${prefix}[${label}]volume=${gain}:enable='between(t,${seconds(c.startMs)},${seconds(c.endMs)})'[${next}]`,
    );
    label = next;
  });
  const delays = cues.map((c, i) => `[${i + 1}:a]adelay=${c.startMs}|${c.startMs}[c${i}]`);
  const mixInputs = [`[${label}]`, ...cues.map((_, i) => `[c${i}]`)].join("");
  const filter = [
    duck.join(""),
    ...delays,
    `${mixInputs}amix=inputs=${cues.length + 1}:duration=first:normalize=0[out]`,
  ].join(";");
  const args = ["-hide_banner", "-nostdin", "-y", "-i", input.sourcePath];
  for (const c of cues) args.push("-i", c.path);
  args.push("-filter_complex", filter, "-map", "[out]", input.outPath);
  return ok(args);
}

import type { Millis } from "../../../core/src/index";
import { localPathArg, secondsToMs } from "./run";

/** Scene score above which a frame starts a new shot (Assumption A-31). */
export const SCENE_THRESHOLD = 0.25;

/**
 * ffmpeg arguments that select frames whose scene score exceeds the threshold and log each one
 * with `showinfo`. Output goes to the null muxer, so no file is written.
 */
export function sceneArgs(filePath: string, threshold: number = SCENE_THRESHOLD): string[] {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold >= 1) {
    throw new RangeError("threshold must be a number above 0 and below 1.");
  }
  return [
    "-hide_banner",
    "-nostdin",
    "-i",
    localPathArg(filePath),
    "-an",
    "-vf",
    `select='gt(scene,${threshold})',showinfo`,
    "-fps_mode",
    "passthrough",
    "-f",
    "null",
    "-",
  ];
}

/** Cut times in milliseconds, read from the `pts_time` field of each `showinfo` line. */
export function parseSceneCuts(stderr: string): Millis[] {
  const cuts: Millis[] = [];
  for (const match of stderr.matchAll(/pts_time:\s*(\d+(?:\.\d+)?)/g)) {
    cuts.push(secondsToMs(Number(match[1])));
  }
  return cuts;
}

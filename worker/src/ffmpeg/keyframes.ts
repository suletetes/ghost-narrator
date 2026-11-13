import type { Millis, Shot } from "../../../core/src/index";
import { keyframeTimeMs } from "../../../core/src/shots";
import { localPathArg } from "./run";

/**
 * ffmpeg arguments that write one frame at `timeMs` to `outPath`. `-y` replaces a frame left by an
 * earlier attempt, so a retried shot does not fail on its own output.
 */
export function frameArgs(filePath: string, timeMs: Millis, outPath: string): string[] {
  return [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-ss",
    (timeMs / 1000).toFixed(3),
    "-i",
    localPathArg(filePath),
    "-frames:v",
    "1",
    localPathArg(outPath),
  ];
}

/** Keyframe arguments for a shot: the midpoint of the shot (REQ-SHT-004). */
export function keyframeArgs(filePath: string, shot: Shot, outPath: string): string[] {
  return frameArgs(filePath, keyframeTimeMs(shot), outPath);
}

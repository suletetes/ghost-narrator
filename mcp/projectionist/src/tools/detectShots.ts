import type { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { parseSceneCuts, sceneArgs } from "@ghost-narrator/worker";
import { buildShots, mergeCuts } from "@ghost-narrator/core/src/shots";
import type { Millis, Result, Shot } from "@ghost-narrator/core";
import type { ToolContext } from "../context";
import { failure, success } from "../errors";
import { probeClip, runStage } from "../ffmpeg";
import {
  detectShotsInput,
  MAX_PARSED_CUTS,
  MAX_PARSED_LOG_BYTES,
  MAX_SHOTS_PER_CALL,
} from "../schemas";
import { resolveTarget } from "../target";

export type DetectShotsInput = z.infer<typeof detectShotsInput>;

export interface ShotPlan {
  durationMs: Millis;
  shots: Shot[];
}

/**
 * Finds the shots of a clip. Scene cuts come from ffmpeg above the threshold. Cuts closer together
 * than the merge window collapse into their first cut (REQ-SHT-002). The shots cover the clip with
 * no gap and no overlap (REQ-SHT-003, AC-MCP-1).
 */
export async function planShots(
  context: ToolContext,
  file: string,
  threshold: number,
  mergeWindowMs: number,
): Promise<Result<ShotPlan>> {
  const probe = await probeClip(context, file);
  if (!probe.ok) return probe;
  const scenes = await runStage(context, "ffmpeg", sceneArgs(file, threshold), "shots");
  if (!scenes.ok) return scenes;
  // A malicious or corrupt clip can make ffmpeg log an unbounded number of showinfo lines. Cap the
  // log text that is parsed, the parsed cuts and the returned shot list (audit #2).
  const parsed = parseSceneCuts(scenes.value.stderr.slice(0, MAX_PARSED_LOG_BYTES)).slice(
    0,
    MAX_PARSED_CUTS,
  );
  const cuts = mergeCuts(parsed, mergeWindowMs).slice(0, MAX_SHOTS_PER_CALL - 1);
  return {
    ok: true,
    value: {
      durationMs: probe.value.durationMs,
      shots: buildShots(cuts, probe.value.durationMs),
    },
  };
}

/** The `detect_shots` tool. The result echoes the threshold and window it used (AC-MCP-2). */
export async function runDetectShots(
  input: DetectShotsInput,
  context: ToolContext,
): Promise<CallToolResult> {
  const file = await resolveTarget(context.workdir, input, context.scratchDir);
  if (!file.ok) return failure(file.error.code, file.error.message);
  const plan = await planShots(context, file.value, input.threshold, input.mergeWindowMs);
  if (!plan.ok) return failure(plan.error.code, plan.error.message);
  return success({
    durationMs: plan.value.durationMs,
    threshold: input.threshold,
    mergeWindowMs: input.mergeWindowMs,
    shots: plan.value.shots.map((shot, index) => ({
      id: shot.id,
      index,
      start: shot.start,
      end: shot.end,
    })),
  });
}

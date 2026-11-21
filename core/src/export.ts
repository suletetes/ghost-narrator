import type { Schedule } from "./index";
import type { SchedulerInput } from "./scheduler";
import { err, ok } from "./result";
import type { Result } from "./result";
import { serializeVtt, toSidecar } from "./webvtt";
import type { ExtendedSidecar } from "./webvtt";

export interface ExportResult {
  vtt: string;
  sidecar: ExtendedSidecar;
}

/**
 * Build the export of a schedule (REQ-EXP-001, REQ-EXP-003, REQ-EXP-004, REQ-EXP-005, REQ-REV-007).
 * Refuses with `E_VALIDATION` when no approved or extended cue exists (AC-EXP-3, A-09). Refuses with
 * `E_EXPORT_BLOCKED`, naming the cue ids, when an approved or extended cue is not placed and not in a
 * pause (AC-EXP-1, SA-027). Otherwise approved cues become timed blocks, extended cues become NOTE
 * blocks and sidecar pauses, and draft and rejected cues appear nowhere (AC-EXP-2, AC-VTT-4).
 */
export function buildExport(input: SchedulerInput & { schedule: Schedule }): Result<ExportResult> {
  const { cues, schedule } = input;
  const active = cues.filter((c) => c.status === "approved" || c.status === "extended");
  if (active.length === 0) {
    return err("E_VALIDATION", "There is no approved or extended cue to export.");
  }
  // A supplied schedule is untrusted: never export a timed block or pause whose cue is not active,
  // even if the schedule claims it is placed (audit finding 5).
  const activeIds = new Set(active.map((c) => c.id));
  const placedCues = schedule.placed.filter((p) => activeIds.has(p.cueId));
  const pausedCues = schedule.pauses.filter((p) => activeIds.has(p.cueId));
  const placed = new Set(placedCues.map((p) => p.cueId));
  const paused = new Set(pausedCues.map((p) => p.cueId));
  const blocked = active.filter((c) => !placed.has(c.id) && !paused.has(c.id)).map((c) => c.id);
  if (blocked.length > 0) {
    return err("E_EXPORT_BLOCKED", `Unplaced cues block the export: ${blocked.join(", ")}.`);
  }
  return ok({
    vtt: serializeVtt(placedCues, pausedCues, cues),
    sidecar: toSidecar(pausedCues),
  });
}

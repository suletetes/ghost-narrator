import type {
  Cue,
  Gap,
  Millis,
  Pause,
  PlacedCue,
  ReadAloud,
  Schedule,
  Shot,
  SpeechSpan,
  UnplacedReason,
} from "./index";
import type { SchedulerConfig } from "./config";
import { deriveGaps, isMillis, validateSpeech, validateReadAloud } from "./gaps";
import { mergeIntervals } from "./intervals";
import type { Interval } from "./intervals";
import { err, ok } from "./result";
import type { Result } from "./result";

/** The single argument of `schedule` (and later `buildExport`). */
export interface SchedulerInput {
  durationMs: Millis;
  speech: SpeechSpan[];
  readAloud: ReadAloud[];
  shots: Shot[];
  cues: Cue[];
  config: SchedulerConfig;
}

function validate(input: SchedulerInput): string | null {
  const { durationMs, speech, readAloud, shots, cues, config } = input;
  if (!isMillis(durationMs) || durationMs === 0) return "Duration must be a positive integer.";
  for (const [k, v] of Object.entries(config)) {
    if (!isMillis(v)) return `Config ${k} must be a non-negative integer.`;
  }
  const bad = validateSpeech(durationMs, speech) ?? validateReadAloud(durationMs, readAloud);
  if (bad) return bad;
  const shotIds = new Set<string>();
  for (const s of shots) {
    if (!isMillis(s.start) || !isMillis(s.end) || s.start >= s.end)
      return `Shot ${s.id} is not a valid interval.`;
    if (shotIds.has(s.id)) return `Shot id ${s.id} is repeated.`;
    shotIds.add(s.id);
  }
  const cueIds = new Set<string>();
  for (const c of cues) {
    if (cueIds.has(c.id)) return `Cue id ${c.id} is repeated.`;
    cueIds.add(c.id);
    if (!isMillis(c.anchor)) return `Cue ${c.id} anchor must be a non-negative integer.`;
    if (c.status === "approved" || c.status === "extended") {
      if (!isMillis(c.duration) || c.duration === 0)
        return `Cue ${c.id} duration must be a positive integer.`;
    }
    if (!shotIds.has(c.shotId)) return `Cue ${c.id} names an unknown shot.`;
  }
  return null;
}

/** Earliest start for a cue of `duration` in `gaps`, or null. `lowest` is the least allowed start. */
function earliestFit(
  gaps: readonly Interval[],
  duration: Millis,
  margin: Millis,
  lowest: Millis,
  highest: Millis,
): Millis | null {
  for (const g of gaps) {
    const lo = Math.max(g.start + margin, lowest);
    const hi = Math.min(g.end - margin - duration, highest);
    if (lo <= hi) return lo;
  }
  return null;
}

/** Move `at` out of the inside of any block, to the nearer block edge (ties go to the start). */
function clampOutsideBlocks(at: Millis, blocks: readonly Interval[], durationMs: Millis): Millis {
  let t = Math.min(Math.max(at, 0), durationMs);
  for (const b of blocks) {
    if (b.start < t && t < b.end) t = t - b.start <= b.end - t ? b.start : b.end;
  }
  return t;
}

/**
 * Pure, deterministic scheduler (REQ-SCH-006). Greedy earliest fit in shot order (design 6, step 3).
 * `approved` cues become placed cues or unplaced entries with a reason; `extended` cues become
 * labeled pauses or unplaced entries with reason `pause-budget`; `draft` and `rejected` cues are
 * ignored (REQ-SCH-010). The scheduler never calls a model.
 */
export function schedule(input: SchedulerInput): Result<Schedule> {
  const bad = validate(input);
  if (bad) return err("E_VALIDATION", bad);
  const { durationMs, speech, readAloud, shots, cues, config } = input;
  const { marginMs: margin, toleranceMs: tol } = config;

  const gapsResult = deriveGaps(durationMs, speech, readAloud);
  if (!gapsResult.ok) return gapsResult;
  const gaps: Gap[] = gapsResult.value;
  const blocks = mergeIntervals([...speech, ...readAloud]);

  const shotIndex = new Map(shots.map((s, i) => [s.id, i]));
  const active = cues
    .filter((c) => c.status === "approved" || c.status === "extended")
    .sort(
      (a, b) =>
        (shotIndex.get(a.shotId) ?? 0) - (shotIndex.get(b.shotId) ?? 0) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );

  const placed: PlacedCue[] = [];
  const pauses: Pause[] = [];
  const unplaced: string[] = [];
  const reasons: Record<string, UnplacedReason> = {};
  let cursor = 0; // earliest start allowed by the cue placed before
  let pauseTotal = 0;

  for (const cue of active) {
    // validate() requires a duration for every approved and extended cue.
    const duration = cue.duration as Millis;
    if (cue.status === "extended") {
      if (duration > config.pauseMaxMs || pauseTotal + duration > config.pauseBudgetMs) {
        unplaced.push(cue.id);
        reasons[cue.id] = "pause-budget";
        continue;
      }
      pauseTotal += duration;
      pauses.push({
        cueId: cue.id,
        at: clampOutsideBlocks(cue.anchor, blocks, durationMs),
        duration: duration,
      });
      continue;
    }

    const low = Math.max(cue.anchor - tol, 0);
    const high = cue.anchor + tol;
    const start = earliestFit(gaps, duration, margin, Math.max(low, cursor), high);
    if (start !== null) {
      placed.push({ cueId: cue.id, start, end: start + duration });
      cursor = start + duration + margin;
      continue;
    }
    unplaced.push(cue.id);
    if (earliestFit(gaps, duration, margin, low, high) !== null) {
      reasons[cue.id] = "order-conflict";
    } else if (earliestFit(gaps, duration, margin, 0, Number.MAX_SAFE_INTEGER) !== null) {
      reasons[cue.id] = "outside-tolerance";
    } else {
      reasons[cue.id] = "no-gap";
    }
  }

  placed.sort((a, b) => a.start - b.start || a.cueId.localeCompare(b.cueId));
  pauses.sort((a, b) => a.at - b.at || a.cueId.localeCompare(b.cueId));
  return ok({ placed, unplaced, pauses, reasons });
}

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
import { placePauses } from "./pauses";
import type { Interval } from "./intervals";
import { err, ok } from "./result";
import type { Result } from "./result";

/** The single argument of `schedule`, and the input part of `buildExport`. */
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
  // Check each named setting explicitly: a missing or NaN value is not a millis value and would
  // otherwise leave arithmetic operations on `undefined`/`NaN`, which silently unplaces every cue.
  for (const k of ["marginMs", "toleranceMs", "pauseMaxMs", "pauseBudgetMs"] as const) {
    if (!isMillis(config[k])) return `Config ${k} must be a non-negative integer.`;
  }
  const bad =
    validateSpeech(durationMs, speech) ?? validateReadAloud(durationMs, readAloud, speech);
  if (bad) return bad;
  const shotIds = new Set<string>();
  const shotById = new Map<string, Shot>();
  for (const s of shots) {
    if (!isMillis(s.start) || !isMillis(s.end) || s.start >= s.end)
      return `Shot ${s.id} is not a valid interval.`;
    if (shotIds.has(s.id)) return `Shot id ${s.id} is repeated.`;
    shotIds.add(s.id);
    shotById.set(s.id, s);
  }
  const blockById = new Map(readAloud.map((r) => [r.id, r]));
  const cueIds = new Set<string>();
  for (const c of cues) {
    if (cueIds.has(c.id)) return `Cue id ${c.id} is repeated.`;
    cueIds.add(c.id);
    // An anchor outside the clip makes the pause search scan up to the anchor's magnitude (BUG-002).
    if (!isMillis(c.anchor) || c.anchor > durationMs)
      return `Cue ${c.id} anchor must be a non-negative integer inside the clip.`;
    if (c.status === "approved" || c.status === "extended") {
      if (!isMillis(c.duration) || c.duration === 0)
        return `Cue ${c.id} duration must be a positive integer.`;
    }
    if ((c.status === "approved" || c.status === "extended") && c.source === "title-card") {
      const block = blockById.get(c.id);
      if (!block) return `Title-card cue ${c.id} has no read-aloud block with the same id.`;
      // The cue is written as the block interval, so its measured duration must describe that
      // whole interval. Otherwise the VTT would claim the wrong spoken length (audit finding 3).
      if (c.duration !== block.end - block.start)
        return `Title-card cue ${c.id} duration must equal its read-aloud block length.`;
    }
    const shot = shotById.get(c.shotId);
    if (!shot) return `Cue ${c.id} names an unknown shot.`;
    if (!(shot.start <= c.anchor && c.anchor < shot.end))
      return `Cue ${c.id} anchor must be inside shot ${c.shotId}.`;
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

/**
 * One partial schedule over the standard cues processed so far. `prev` links to the schedule before
 * the last placed cue, so schedules share their prefixes instead of copying them.
 */
interface Choice {
  count: number;
  disp: number;
  cueIndex: number;
  start: number;
  prev: Choice | null;
}

const EMPTY: Choice = { count: 0, disp: 0, cueIndex: -1, start: -1, prev: null };

/** Starts of the placed cues in cue order. */
function startsOf(c: Choice): number[] {
  const out: number[] = [];
  for (let n: Choice | null = c; n !== null && n.prev !== null; n = n.prev) out.push(n.start);
  return out.reverse();
}

/**
 * Negative when `a` is the better schedule: more placed cues, then less total displacement (distance
 * from each start to its anchor), then the earliest starts in cue order. The order is total and
 * deterministic (REQ-SCH-005, REQ-SCH-006).
 */
function compareChoice(a: Choice, b: Choice): number {
  if (a.count !== b.count) return b.count - a.count;
  if (a.disp !== b.disp) return a.disp - b.disp;
  const sa = startsOf(a);
  const sb = startsOf(b);
  for (let i = 0; i < sa.length; i++) {
    const d = (sa[i] as number) - (sb[i] as number);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Pareto front over schedule end times. Entries are sorted by `end`, and their values improve along
 * the list, so the best schedule that ends at or before time t is the last entry with end <= t.
 */
interface Frontier {
  end: number;
  choice: Choice;
}

function bestEndingBy(frontier: readonly Frontier[], t: number): Choice {
  let lo = 0;
  let hi = frontier.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((frontier[mid] as Frontier).end <= t) lo = mid;
    else hi = mid - 1;
  }
  return (frontier[lo] as Frontier).choice;
}

/** Order of frontier entries: by end, then by `compareChoice`. Both lists are kept in this order. */
function byEnd(a: Frontier, b: Frontier): number {
  return a.end - b.end || compareChoice(a.choice, b.choice);
}

/** Merges two lists that are already sorted by `byEnd`, in linear time. */
function mergeByEnd(a: readonly Frontier[], b: readonly Frontier[]): Frontier[] {
  const out: Frontier[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (byEnd(a[i] as Frontier, b[j] as Frontier) <= 0) out.push(a[i++] as Frontier);
    else out.push(b[j++] as Frontier);
  }
  while (i < a.length) out.push(a[i++] as Frontier);
  while (j < b.length) out.push(b[j++] as Frontier);
  return out;
}

/** Index of the first frontier entry whose end is at least `t`, or the frontier length. */
function firstEndAtLeast(frontier: readonly Frontier[], t: number): number {
  let lo = 0;
  let hi = frontier.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((frontier[mid] as Frontier).end < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

interface DpCue {
  index: number;
  duration: Millis;
  anchor: Millis;
  low: Millis;
  high: Millis;
}

/**
 * Algorithm 2 (design 4 item 6, ADR 0014): exact dynamic program over every integer start in each
 * cue's window. Cues are visited in shot order. Each step extends the Pareto front with every start
 * the cue can take in a gap, with at least the margin after the schedule before it.
 */
function placeExact(
  cues: readonly DpCue[],
  gaps: readonly Gap[],
  margin: Millis,
): Map<number, Millis> {
  const frontier: Frontier[] = [{ end: Number.NEGATIVE_INFINITY, choice: EMPTY }];
  for (const cue of cues) {
    const fresh: Frontier[] = [];
    for (const g of gaps) {
      const first = Math.max(g.start + margin, cue.low);
      const last = Math.min(g.end - margin - cue.duration, cue.high);
      for (let s = first; s <= last; s++) {
        const prev = bestEndingBy(frontier, s - margin);
        const choice: Choice = {
          count: prev.count + 1,
          disp: prev.disp + Math.abs(s - cue.anchor),
          cueIndex: cue.index,
          start: s,
          prev,
        };
        fresh.push({ end: s + cue.duration, choice });
      }
    }
    if (fresh.length === 0) continue;
    fresh.sort(byEnd);
    // Frontier entries that end before the first new end sort before every new entry, and the
    // filter keeps them unchanged. Only the tail from `from` is merged and filtered again.
    const from = firstEndAtLeast(frontier, (fresh[0] as Frontier).end);
    const merged = mergeByEnd(frontier.slice(from), fresh);
    frontier.length = from;
    for (const f of merged) {
      const last = frontier[frontier.length - 1];
      if (last === undefined || compareChoice(f.choice, last.choice) < 0) frontier.push(f);
    }
  }
  const best = (frontier[frontier.length - 1] as Frontier).choice;
  const starts = new Map<number, Millis>();
  for (let n: Choice | null = best; n !== null && n.prev !== null; n = n.prev) {
    starts.set(n.cueIndex, n.start);
  }
  return starts;
}

/**
 * Pure, deterministic scheduler (REQ-SCH-006, ADR 0014). `approved` standard cues are placed by the
 * exact dynamic program. A title-card cue is placed at its read-aloud block (N-09). `extended` cues
 * become labeled pauses or unplaced entries with reason `pause-budget`. `draft` and `rejected` cues
 * are ignored (REQ-SCH-010). The scheduler never calls a model.
 */
export function schedule(input: SchedulerInput): Result<Schedule> {
  const bad = validate(input);
  if (bad) return err("E_VALIDATION", bad);
  const { durationMs, speech, readAloud, shots, cues, config } = input;
  const { marginMs: margin, toleranceMs: tol } = config;

  const gapsResult = deriveGaps(durationMs, speech, readAloud);
  if (!gapsResult.ok) return gapsResult;
  const gaps: Gap[] = gapsResult.value;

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

  // Shot order of every active cue, so unplaced entries keep the order of the cue list.
  const position = new Map(active.map((c, i) => [c.id, i]));
  const standard: Cue[] = [];
  for (const cue of active) {
    // N-09: a title-card cue sits at its read-aloud block, whatever its active status. An extended
    // title-card cue must not fall through to the generic pause path (BUG-003).
    if (cue.source === "title-card") {
      const block = readAloud.find((r) => r.id === cue.id);
      // A stored title-card cue can outlive its block (for example after an OCR retry changed the
      // card id). Fail with a validation error instead of dereferencing a missing block.
      if (block === undefined) {
        return err("E_VALIDATION", `Title-card cue ${cue.id} has no read-aloud block.`);
      }
      placed.push({ cueId: cue.id, start: block.start, end: block.end });
      continue;
    }
    // Extended cues are placed as pauses in pauses.ts, after the standard cues.
    if (cue.status === "extended") continue;
    standard.push(cue);
  }

  const dpCues: DpCue[] = standard.map((cue, index) => ({
    index,
    duration: cue.duration as Millis,
    anchor: cue.anchor,
    low: Math.max(cue.anchor - tol, 0),
    high: cue.anchor + tol,
  }));
  const chosen = placeExact(dpCues, gaps, margin);

  standard.forEach((cue, index) => {
    const start = chosen.get(index);
    const duration = cue.duration as Millis;
    if (start !== undefined) {
      placed.push({ cueId: cue.id, start, end: start + duration });
      return;
    }
    unplaced.push(cue.id);
    const dp = dpCues[index] as DpCue;
    if (earliestFit(gaps, duration, margin, dp.low, dp.high) !== null) {
      reasons[cue.id] = "order-conflict";
    } else if (earliestFit(gaps, duration, margin, 0, Number.MAX_SAFE_INTEGER) !== null) {
      reasons[cue.id] = "outside-tolerance";
    } else {
      reasons[cue.id] = "no-gap";
    }
  });

  // Active title-card cues were already placed at their block above (BUG-003); passing them to
  // placePauses would schedule the same cue twice, once as a timed block and once as a pause.
  const pauseCues = active.filter((cue) => cue.source !== "title-card");
  const paused = placePauses({ durationMs, speech, readAloud, config }, placed, pauseCues);
  pauses.push(...paused.pauses);
  for (const entry of paused.unplaced) {
    unplaced.push(entry.cueId);
    reasons[entry.cueId] = entry.reason;
  }

  placed.sort((a, b) => a.start - b.start || a.cueId.localeCompare(b.cueId));
  pauses.sort((a, b) => a.at - b.at || a.cueId.localeCompare(b.cueId));
  unplaced.sort((a, b) => (position.get(a) ?? 0) - (position.get(b) ?? 0));
  return ok({ placed, unplaced, pauses, reasons });
}

import type { Cue, ReadAloud, Shot, UnplacedReason } from "@ghost-narrator/core";
import type { TimelineBlock, FrameRate } from "../timeline/model";
import type { PlayableCue } from "../player/player-logic";

/** What the studio reads from `GET /api/projects/[id]`. The cue and timeline fields are the core shapes. */
export interface StudioData {
  project: {
    title: string;
    state: string;
    durationMs: number;
    voiceId?: string | undefined;
    speakingRate?: number | undefined;
    frameRateNumerator?: number | undefined;
    frameRateDenominator?: number | undefined;
    cast?: string[] | undefined;
  };
  cues: Array<Cue & { version: number }>;
  /** Cue ids whose text holds a listed instruction phrase (REQ-SEC-023). Absent in older responses. */
  instructionFlaggedCueIds?: string[] | undefined;
  timeline: {
    version: number;
    speech: Array<{ id: string; start: number; end: number }>;
    readAloud: ReadAloud[];
    shots: Shot[];
  };
  schedule: {
    placed: Array<{ cueId: string; start: number; end: number }>;
    pauses: Array<{ cueId: string; at: number; duration: number }>;
    /** Why each approved cue is unplaced, keyed by cue id (REQ-SCH-018). Absent in older responses. */
    reasons?: Record<string, UnplacedReason> | undefined;
  } | null;
  /** Why the schedule is null when the scheduler refused the stored input. Absent in older responses. */
  scheduleError?: { code: string; message: string } | null | undefined;
  videoUrl: string | null;
}

/**
 * True when an approved cue is neither placed nor paused in the schedule. The studio offers the
 * shorter-version action for such a cue (REQ-CRT-003, action A12). No schedule means nothing is unplaced.
 */
export function isUnplaced(
  cue: { id: string; status: string },
  schedule: StudioData["schedule"],
): boolean {
  if (cue.status !== "approved" || schedule === null) return false;
  return (
    !schedule.placed.some((p) => p.cueId === cue.id) &&
    !schedule.pauses.some((p) => p.cueId === cue.id)
  );
}

/** The frame rate of the project, or 30/1 with `assumed` set when none is recorded. */
export function frameRateOf(
  project: Pick<StudioData["project"], "frameRateNumerator" | "frameRateDenominator">,
): { rate: FrameRate; assumed: boolean } {
  const n = project.frameRateNumerator;
  const d = project.frameRateDenominator;
  if (n !== undefined && d !== undefined && n > 0 && d > 0)
    return { rate: { numerator: n, denominator: d }, assumed: false };
  return { rate: { numerator: 30, denominator: 1 }, assumed: true };
}

/** Cue number as the studio shows it: the position in the cue list. */
function cueLabel(data: StudioData, cueId: string): string {
  const index = data.cues.findIndex((c) => c.id === cueId);
  const cue = data.cues[index];
  return `Cue ${index + 1}${cue ? `, ${cue.status}` : ""}`;
}

/** Blocks for the timeline: speech, read-aloud blocks, placed cues and pauses. */
export function timelineBlocks(data: StudioData): TimelineBlock[] {
  const blocks: TimelineBlock[] = [];
  for (const s of data.timeline.speech)
    blocks.push({
      id: `speech-${s.id}`,
      lane: "speech",
      start: s.start,
      end: s.end,
      label: "Speech",
    });
  for (const r of data.timeline.readAloud) {
    blocks.push({
      id: `read-${r.id}`,
      lane: "read-aloud",
      start: r.start,
      end: r.end,
      label: `Read aloud: ${r.text}`,
    });
  }
  for (const p of data.schedule?.placed ?? []) {
    blocks.push({
      id: `cue-${p.cueId}`,
      lane: "cues",
      start: p.start,
      end: p.end,
      label: cueLabel(data, p.cueId),
    });
  }
  for (const p of data.schedule?.pauses ?? []) {
    blocks.push({
      id: `pause-${p.cueId}`,
      lane: "pauses",
      start: p.at,
      end: p.at + p.duration,
      label: `Pause for ${cueLabel(data, p.cueId)}`,
    });
  }
  return blocks;
}

/**
 * Cues to play in Listen mode: approved and extended cues that the schedule placed or paused. An
 * extended cue starts at its pause. `audioUrls` maps a cue id to its link. Cues without a link are
 * returned in `missing`, so the page can say which audio is not available.
 */
export function playableCues(
  data: StudioData,
  audioUrls: Record<string, string>,
): { cues: PlayableCue[]; missing: string[] } {
  const cues: PlayableCue[] = [];
  const missing: string[] = [];
  const schedule = data.schedule;
  for (const cue of data.cues) {
    if (cue.status !== "approved" && cue.status !== "extended") continue;
    const placed = schedule?.placed.find((p) => p.cueId === cue.id);
    const pause = schedule?.pauses.find((p) => p.cueId === cue.id);
    const start = cue.status === "extended" ? pause?.at : placed?.start;
    if (start === undefined) continue;
    const url = audioUrls[cue.id];
    if (url === undefined) {
      missing.push(cue.id);
      continue;
    }
    cues.push({
      id: cue.id,
      text: cue.text,
      start,
      duration: cue.duration,
      extended: cue.status === "extended",
      audioUrl: url,
    });
  }
  return { cues, missing };
}

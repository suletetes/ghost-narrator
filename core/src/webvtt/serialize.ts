import type { Cue, Millis, Pause, PlacedCue } from "../index.ts";
import { escapeCueText, normalizeCueText } from "./parse.ts";

/** Sidecar file for extended cues. Times are integer milliseconds (ghost-narrator design, section 3). */
export interface ExtendedSidecar {
  schemaVersion: 1;
  pauses: { cueId: string; atMs: Millis; durationMs: Millis }[];
}

export function formatTimestamp(ms: Millis): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (n: number, w: number) => String(n).padStart(w, "0");
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}.${pad(ms % 1000, 3)}`;
}

// An identifier line must not look like a timing line or a skipped block. `$` also matches before a
// trailing newline, so line breaks are checked separately before an id is written into the header.
const SAFE_ID = /^(?!NOTE|STYLE|REGION|WEBVTT)[A-Za-z0-9_.:-]+$/;

function isSafeId(id: string): boolean {
  return SAFE_ID.test(id) && !id.includes("-->") && !/[\r\n\u2028\u2029]/.test(id);
}

/**
 * Serialize placed cues as WebVTT. Timed blocks come first, sorted by start, then one NOTE block per
 * extended pause (REQ-EXP-005). The first line of a NOTE block names the cue, its pause time and its
 * duration in milliseconds. Text is normalized and escaped (REQ-EXP-008). Only the cues given are
 * written; choosing approved cues is the export builder's job.
 */
export function serializeVtt(
  placed: readonly PlacedCue[],
  pauses: readonly Pause[],
  cues: readonly Cue[],
): string {
  const byId = new Map(cues.map((c) => [c.id, c]));
  const timed = [...placed]
    .sort((a, b) => a.start - b.start || a.end - b.end || (a.cueId < b.cueId ? -1 : 1))
    .map((p) => {
      const text = escapeCueText(normalizeCueText(byId.get(p.cueId)?.text ?? ""));
      const id = isSafeId(p.cueId) ? `${p.cueId}\n` : "";
      return `${id}${formatTimestamp(p.start)} --> ${formatTimestamp(p.end)}\n${text}\n`;
    });
  const notes = sortedPauses(pauses).map((p) => {
    const text = escapeCueText(normalizeCueText(byId.get(p.cueId)?.text ?? ""));
    // The same gate as for timed ids: a raw cueId must not be able to inject lines or timing
    // syntax into the NOTE header. The pause metadata is kept either way (audit finding 2).
    const label = isSafeId(p.cueId) ? `cueId ${p.cueId}: ` : "";
    const head = `NOTE ${label}pause ${p.at} ms, duration ${p.duration} ms`;
    return `${head}\n${text}\n`;
  });
  return ["WEBVTT\n", ...timed, ...notes].join("\n");
}

function sortedPauses(pauses: readonly Pause[]): Pause[] {
  return [...pauses].sort(
    (a, b) => a.at - b.at || (a.cueId < b.cueId ? -1 : a.cueId > b.cueId ? 1 : 0),
  );
}

/** Sidecar record for extended cues, because standard players do not pause (REQ-EXP-005, REQ-EXP-011). */
export function toSidecar(pauses: readonly Pause[]): ExtendedSidecar {
  return {
    schemaVersion: 1,
    pauses: sortedPauses(pauses).map((p) => ({
      cueId: p.cueId,
      atMs: p.at,
      durationMs: p.duration,
    })),
  };
}

/** Sidecar JSON text: the record from `toSidecar`, pretty printed, with a final newline. */
export function serializeSidecar(pauses: readonly Pause[]): string {
  return `${JSON.stringify(toSidecar(pauses), null, 2)}\n`;
}

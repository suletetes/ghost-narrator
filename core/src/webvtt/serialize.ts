import type { Cue, Millis, PlacedCue } from "../index.ts";
import { escapeCueText, normalizeCueText } from "./parse.ts";

export function formatTimestamp(ms: Millis): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (n: number, w: number) => String(n).padStart(w, "0");
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}.${pad(ms % 1000, 3)}`;
}

// An identifier line must not look like a timing line or a skipped block.
const SAFE_ID = /^(?!NOTE|STYLE|REGION|WEBVTT)[A-Za-z0-9_.:-]+$/;

/**
 * Serialize placed cues as WebVTT, sorted by start. Text is normalized and escaped (REQ-EXP-008).
 * Only the cues given are written; choosing approved cues is the export builder's job.
 * Extended cues have no timed cue in the file: their NOTE line and sidecar are Planned (PC-T08).
 */
export function serializeVtt(placed: readonly PlacedCue[], cues: readonly Cue[]): string {
  const byId = new Map(cues.map((c) => [c.id, c]));
  const blocks = [...placed]
    .sort((a, b) => a.start - b.start || a.end - b.end || (a.cueId < b.cueId ? -1 : 1))
    .map((p) => {
      const text = escapeCueText(normalizeCueText(byId.get(p.cueId)?.text ?? ""));
      const id = SAFE_ID.test(p.cueId) && !p.cueId.includes("-->") ? `${p.cueId}\n` : "";
      return `${id}${formatTimestamp(p.start)} --> ${formatTimestamp(p.end)}\n${text}\n`;
    });
  return ["WEBVTT\n", ...blocks].join("\n");
}

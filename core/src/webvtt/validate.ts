import { err, ok } from "../result.ts";
import type { Result } from "../result.ts";
import { parseVtt } from "./parse.ts";

/** Report the first problem with a line number (AC-VTT-3). */
export function validateVtt(text: string): Result<{ cueCount: number }> {
  const parsed = parseVtt(text);
  if (!parsed.ok) return parsed;
  const cues = parsed.value;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (!c) continue;
    if (c.start >= c.end)
      return err("E_VALIDATION", `Line ${c.line}: cue start is not before its end.`);
    if (c.text.trim() === "") return err("E_VALIDATION", `Line ${c.line}: cue text is empty.`);
    const prev = cues[i - 1];
    if (prev && c.start < prev.start)
      return err("E_VALIDATION", `Line ${c.line}: cues are out of order.`);
    if (prev && c.start < prev.end)
      return err("E_VALIDATION", `Line ${c.line}: cue overlaps the one before it.`);
  }
  return ok({ cueCount: cues.length });
}

export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Where Tab or Shift+Tab should move inside a dialog, as an index into its focusable
 * elements. Returns null when the browser's own move is fine (focus is inside and not on an edge).
 */
export function trapTarget(count: number, activeIndex: number, shift: boolean): number | null {
  if (count === 0) return -1;
  if (activeIndex < 0) return shift ? count - 1 : 0;
  if (shift && activeIndex === 0) return count - 1;
  if (!shift && activeIndex === count - 1) return 0;
  return null;
}

/** Index to move to for arrow keys in a listbox, clamped, with Home and End. */
export function listIndex(key: string, current: number, count: number): number {
  if (count === 0) return -1;
  if (key === "ArrowDown") return Math.min(current + 1, count - 1);
  if (key === "ArrowUp") return Math.max(current - 1, 0);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return current;
}

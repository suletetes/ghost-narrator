/** Id of the one live region host in the root layout. */
export const LIVE_REGION_ID = "gn-live";

/**
 * Write a message to the single polite live region. Clearing first makes a repeated
 * message announce again. Does nothing outside a browser.
 */
export function announce(message: string): void {
  if (typeof document === "undefined") return;
  const host = document.getElementById(LIVE_REGION_ID);
  if (!host) return;
  host.textContent = "";
  host.textContent = message;
}

/** Id of the assertive alert region in the root layout, for errors (REQ-A11Y-016). */
export const ALERT_REGION_ID = "gn-alert-region";

/**
 * Write an error to the assertive alert region, so a screen reader announces it at once. Use this for
 * every form or action error. Use `announce` for progress and results (REQ-A11Y-007).
 */
export function announceAlert(message: string): void {
  if (typeof document === "undefined") return;
  const host = document.getElementById(ALERT_REGION_ID);
  if (!host) return;
  host.textContent = "";
  host.textContent = message;
}

/** Event name the toast host listens for. */
export const TOAST_EVENT = "gn:toast";

/** Announce to screen readers and show a short visible toast. */
export function notify(message: string): void {
  announce(message);
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string>(TOAST_EVENT, { detail: message }));
}

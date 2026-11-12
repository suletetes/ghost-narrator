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

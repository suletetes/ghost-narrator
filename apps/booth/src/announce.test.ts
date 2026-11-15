// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ALERT_REGION_ID, LIVE_REGION_ID, announce, announceAlert } from "./announce";

// REQ-A11Y-007 (polite for progress and results) and REQ-A11Y-016 (assertive for errors).

beforeEach(() => {
  document.body.innerHTML = `<div id="${LIVE_REGION_ID}" aria-live="polite"></div><div id="${ALERT_REGION_ID}" aria-live="assertive"></div>`;
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("announce regions", () => {
  it("writes an error to the assertive alert region and leaves the polite region empty", () => {
    announceAlert("The speech map could not be saved.");
    expect(document.getElementById(ALERT_REGION_ID)?.textContent).toBe(
      "The speech map could not be saved.",
    );
    expect(document.getElementById(ALERT_REGION_ID)?.getAttribute("aria-live")).toBe("assertive");
    expect(document.getElementById(LIVE_REGION_ID)?.textContent).toBe("");
  });

  it("writes a result to the polite region and leaves the alert region empty", () => {
    announce("Settings saved.");
    expect(document.getElementById(LIVE_REGION_ID)?.textContent).toBe("Settings saved.");
    expect(document.getElementById(ALERT_REGION_ID)?.textContent).toBe("");
  });

  it("replaces the previous error instead of appending to it", () => {
    announceAlert("Same error.");
    announceAlert("Same error.");
    expect(document.getElementById(ALERT_REGION_ID)?.textContent).toBe("Same error.");
  });
});

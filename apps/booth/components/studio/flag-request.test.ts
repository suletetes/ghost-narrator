// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { requestCueFlag } from "./flag-request";

// REQ-STU-011 and AC-STU-8: a flag writes an audit record and changes no status. A failed request must
// come back as a message, never as a rejected promise, because the studio calls it without a catch.

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requestCueFlag", () => {
  it("posts the flag and says the status did not change", async () => {
    const fetchMock = vi.fn(async () => Response.json({ decision: {} }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await requestCueFlag("p1", "c1");
    expect(result).toEqual({
      ok: true,
      message: "Cue flagged for review. Its status did not change.",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/projects/p1/cues/c1/flag",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("returns the coded error the server sends", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "E_NOT_FOUND", message: "Cue not found." } },
          { status: 404 },
        ),
      ),
    );
    expect(await requestCueFlag("p1", "c1")).toEqual({
      ok: false,
      message: "E_NOT_FOUND: Cue not found.",
    });
  });

  it("returns a message, not a rejection, when the request cannot be sent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const result = await requestCueFlag("p1", "c1");
    expect(result.ok).toBe(false);
    expect(result.message).toBe("The flag could not be sent. Check the connection and try again.");
  });
});

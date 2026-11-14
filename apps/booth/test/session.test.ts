// @vitest-environment node
import { describe, expect, it } from "vitest";
import { auditActorLabel } from "../lib/session";

describe("auditActorLabel (REQ-AUD-001, AC-AUTH-1)", () => {
  it("is the class and the first six hex characters of SHA-256 of the session id", () => {
    // sha256("known-session") begins e1c699 (checked with node:crypto).
    expect(auditActorLabel({ id: "known-session", class: "describer" })).toEqual({
      ok: true,
      value: "describer:e1c699",
    });
    expect(auditActorLabel({ id: "known-session", class: "visitor" })).toEqual({
      ok: true,
      value: "visitor:e1c699",
    });
  });
});

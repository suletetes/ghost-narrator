import { describe, expect, it } from "vitest";
import {
  actorLabel,
  allowedRoutes,
  authorizeFlag,
  authorizeProject,
  validateActorLabel,
  verifyInvite,
} from "../src/authz";
import type { Session } from "../src/authz";
import type { Project } from "../src/index";

const base: Project = {
  id: "p1",
  title: "t",
  videoKey: "k",
  durationMs: 1000,
  state: "in-review",
  createdAt: "2026-01-01T00:00:00Z",
};
const owned: Project = { ...base, ownerSessionId: "sess-a" };
const describerA: Session = { id: "sess-a", class: "describer" };
const describerB: Session = { id: "sess-b", class: "describer" };
const visitorA: Session = { id: "sess-a", class: "visitor" };

describe("verifyInvite (REQ-SEC-007, AC-AUTH-1)", () => {
  it("accepts the exact code", () => {
    expect(verifyInvite("open-sesame", "open-sesame")).toBe(true);
  });
  it("rejects wrong, empty and non-string input", () => {
    expect(verifyInvite("open-sesamX", "open-sesame")).toBe(false);
    expect(verifyInvite("open", "open-sesame")).toBe(false);
    expect(verifyInvite("", "")).toBe(false);
    expect(verifyInvite(undefined, "open-sesame")).toBe(false);
    expect(verifyInvite(42, "open-sesame")).toBe(false);
  });
});

describe("actorLabel (REQ-SEC-017, AC-AUTH-1)", () => {
  it("joins the session class and the six-hex hash that Booth computes", () => {
    expect(actorLabel("describer", "ab12cd")).toEqual({ ok: true, value: "describer:ab12cd" });
    expect(actorLabel("visitor", "000000")).toEqual({ ok: true, value: "visitor:000000" });
  });
  it("refuses a hash that is not exactly six lower-case hex characters", () => {
    for (const bad of ["AB12CD", "ab12c", "ab12cdf", "ab12cg", ""]) {
      expect(actorLabel("describer", bad)).toMatchObject({
        ok: false,
        error: { code: "E_VALIDATION" },
      });
    }
  });
});

describe("authorizeProject read", () => {
  it("lets the owner read, whatever the class", () => {
    expect(authorizeProject(visitorA, owned, "read").ok).toBe(true);
  });
  it("lets anyone read a published project with no owner", () => {
    expect(authorizeProject({ id: "x", class: "visitor" }, base, "read").ok).toBe(true);
  });
  it("hides another session's project as E_NOT_FOUND", () => {
    expect(authorizeProject(describerB, owned, "read")).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
});

describe("authorizeProject mutate (REQ-SEC-018, REQ-SEC-019, REQ-SEC-021)", () => {
  it("lets the owning describer mutate", () => {
    expect(authorizeProject(describerA, owned, "mutate")).toMatchObject({ ok: true });
  });
  it("refuses a visitor with E_AUTH_INVITE, even on its own project", () => {
    expect(authorizeProject(visitorA, owned, "mutate")).toMatchObject({
      ok: false,
      error: { code: "E_AUTH_INVITE" },
    });
  });
  it("returns E_NOT_FOUND for a describer who is not the owner", () => {
    expect(authorizeProject(describerB, owned, "mutate")).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
  it("never lets a session mutate a published project", () => {
    expect(authorizeProject(describerA, base, "mutate")).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
  it("treats a missing project as E_NOT_FOUND", () => {
    expect(authorizeProject(describerA, null, "mutate")).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
  it("checks the session class before existence, so a visitor cannot tell a missing project apart", () => {
    expect(authorizeProject(visitorA, null, "mutate")).toMatchObject({
      ok: false,
      error: { code: "E_AUTH_INVITE" },
    });
  });
});

describe("validateActorLabel (N-01)", () => {
  it("accepts describer or visitor with six lower-case hex characters, and system", () => {
    for (const good of ["describer:ab12cd", "visitor:000000", "system"]) {
      expect(validateActorLabel(good)).toMatchObject({ ok: true, value: good });
    }
  });
  it("returns E_VALIDATION for any other prefix or shape", () => {
    for (const bad of [
      "admin:ab12cd",
      "describer:AB12CD",
      "describer:ab12c",
      "visitor:ab12cdx",
      "describer:ab12cd ",
      "SYSTEM",
      "",
    ]) {
      expect(validateActorLabel(bad)).toMatchObject({
        ok: false,
        error: { code: "E_VALIDATION" },
      });
    }
  });
  it("accepts every label that actorLabel produces", () => {
    for (const label of [actorLabel("describer", "0a1b2c"), actorLabel("visitor", "0a1b2c")]) {
      expect(label.ok && validateActorLabel(label.value).ok).toBe(true);
    }
  });
});

describe("authorizeFlag (N-02)", () => {
  it("lets a visitor flag a published or demo project (the visitor row)", () => {
    expect(authorizeFlag(visitorA, base)).toMatchObject({ ok: true });
  });
  it("returns E_NOT_FOUND for a visitor on an owned project", () => {
    expect(authorizeFlag(visitorA, owned)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
  it("lets the owning describer flag its own project", () => {
    expect(authorizeFlag(describerA, owned)).toMatchObject({ ok: true });
  });
  it("returns E_NOT_FOUND for a describer who is not the owner", () => {
    expect(authorizeFlag(describerB, owned)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
  it("returns E_NOT_FOUND for a describer flagging a published project (the published-flag row)", () => {
    expect(authorizeFlag(describerA, base)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
  it("returns E_NOT_FOUND for a missing project", () => {
    expect(authorizeFlag(visitorA, null)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
});

describe("allowedRoutes (design 9.1 route matrix)", () => {
  it("gives a visitor read and flag only", () => {
    expect(allowedRoutes(visitorA)).toEqual(["read", "flag"]);
  });
  it("gives a describer every route class", () => {
    expect(allowedRoutes(describerA)).toEqual([
      "read",
      "create",
      "analyze",
      "cancel",
      "owner-write",
      "flag",
    ]);
  });
});

import { describe, expect, it } from "vitest";
import { actorLabel, authorizeProject, verifyInvite } from "../src/authz";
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

describe("verifyInvite (REQ-SEC-007)", () => {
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

describe("actorLabel (REQ-SEC-017)", () => {
  it("is derived from the session class and a short hash of the session id", () => {
    const label = actorLabel(describerA);
    expect(label).toMatch(/^describer:[0-9a-f]{6}$/);
    expect(label).toBe(actorLabel(describerA));
    expect(label).not.toBe(actorLabel(describerB));
    expect(label).not.toContain("sess-a");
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
});

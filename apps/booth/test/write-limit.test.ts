// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createProject } from "../app/api/projects/route";
import { POST as cancelRun } from "../app/api/projects/[id]/analyze/cancel/route";
import { acceptInvite } from "../lib/gate";
import { getRepository } from "../lib/repository";
import { resolveSession } from "../lib/session";

// REQ-SEC-024 and booth design 6.3: every write route shares one limit of 30 writes a minute per session.
// Create project and cancel count no writes of their own in the library, so the route must count them.

const NOW = new Date("2026-11-13T12:00:30.000Z");

/** A describer's session cookie. The shared in-memory repository holds the session. */
async function describerCookie(): Promise<string> {
  const repo = getRepository();
  const visitor = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!visitor.ok || visitor.value.newToken === null) throw new Error("setup failed");
  const accepted = await acceptInvite(repo, visitor.value.session, "code", "code");
  if (!accepted.ok) throw new Error("setup failed");
  return `__Host-gn_session=${visitor.value.newToken}`;
}

function createRequest(cookie: string, n: number): Request {
  return new Request("http://localhost/api/projects", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ title: `Clip ${n}` }),
  });
}

function cancelRequest(cookie: string, id: string): Request {
  return new Request(`http://localhost/api/projects/${id}/analyze/cancel`, {
    method: "POST",
    headers: { cookie },
  });
}

describe("write limit on every write route (REQ-SEC-024, booth design 6.3)", () => {
  beforeEach(() => {
    // An empty DDB_TABLE keeps the in-memory repository the routes share. S3_BUCKET is read by openRoute.
    vi.stubEnv("DDB_TABLE", "");
    vi.stubEnv("S3_BUCKET", "ghost-narrator-test");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("refuses the 31st write in one minute with E_RATE_LIMITED and Retry-After 60, on the create and cancel routes", async () => {
    const cookie = await describerCookie();
    let projectId = "";
    for (let n = 1; n <= 30; n++) {
      const created = await createProject(createRequest(cookie, n));
      expect(created.status).toBe(201);
      if (n === 1) projectId = ((await created.json()) as { project: { id: string } }).project.id;
    }

    const refused = await createProject(createRequest(cookie, 31));
    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBe("60");
    expect(((await refused.json()) as { error: { code: string } }).error.code).toBe(
      "E_RATE_LIMITED",
    );

    // The cancel route draws on the same minute's count, so it is refused too.
    const cancelled = await cancelRun(cancelRequest(cookie, projectId), {
      params: Promise.resolve({ id: projectId }),
    });
    expect(cancelled.status).toBe(429);
  });

  it("starts a new count in the next minute", async () => {
    const cookie = await describerCookie();
    for (let n = 1; n <= 30; n++) await createProject(createRequest(cookie, n));
    vi.setSystemTime(new Date("2026-11-13T12:01:00.000Z"));
    const next = await createProject(createRequest(cookie, 31));
    expect(next.status).toBe(201);
  });
});

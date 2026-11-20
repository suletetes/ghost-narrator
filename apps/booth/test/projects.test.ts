// @vitest-environment node
import type { Session } from "@ghost-narrator/core";
import { describe, expect, it } from "vitest";
import { MemoryRepository } from "../lib/repository/memory";
import { createProjectSchema, uploadUrlSchema } from "../lib/project-schemas";
import {
  MAX_UPLOAD_BYTES,
  createProject,
  deleteProject,
  listProjects,
  projectPrefixes,
  readProject,
  requestUpload,
  sourceKey,
  validateCast,
} from "../lib/projects";
import type { ProjectDeps } from "../lib/projects";
import { resolveSession, markDescriber } from "../lib/session";
import { fileProblem } from "../components/projects/ProjectLibrary";
import type { ObjectStorage } from "../lib/storage";
import { s3Storage } from "../lib/storage";
import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import type { S3Client } from "@aws-sdk/client-s3";

const NOW = new Date("2026-11-13T12:00:00.000Z");

/** Records every storage call so tests can prove what was and was not touched. */
class FakeStorage implements ObjectStorage {
  readonly presigned: Array<{
    key: string;
    contentType: string;
    sizeBytes: number;
    expiresInSeconds: number;
  }> = [];
  readonly deleted: string[] = [];

  async presignUpload(input: {
    key: string;
    contentType: string;
    sizeBytes: number;
    expiresInSeconds: number;
  }): Promise<string> {
    this.presigned.push(input);
    return `https://bucket.example.test/${input.key}?signature=fake`;
  }

  async presignDownload(key: string): Promise<string> {
    return `https://bucket.example.test/${key}?signature=fake`;
  }

  async exists(): Promise<boolean> {
    return true;
  }

  async putText(): Promise<void> {}

  async deletePrefix(prefix: string): Promise<void> {
    this.deleted.push(prefix);
  }
}

/** Holds real object keys, so a test can see which objects a delete leaves behind. */
class KeyedStorage extends FakeStorage {
  constructor(readonly keys: Set<string> = new Set()) {
    super();
  }

  override async deletePrefix(prefix: string): Promise<void> {
    await super.deletePrefix(prefix);
    for (const key of [...this.keys]) {
      if (key.startsWith(prefix)) this.keys.delete(key);
    }
  }
}

let counter = 0;
function deps(repo: MemoryRepository, storage: FakeStorage): ProjectDeps {
  return {
    repo,
    storage,
    now: NOW,
    newId: () => `${String(++counter).padStart(32, "0")}`,
  };
}

async function sessionFor(repo: MemoryRepository, describerClass: boolean): Promise<Session> {
  const r = await resolveSession(new Request("http://localhost/"), repo, NOW);
  if (!r.ok) throw new Error("setup failed");
  if (!describerClass) return r.value.session;
  const upgraded = await markDescriber(repo, r.value.session);
  if (!upgraded.ok) throw new Error("setup failed");
  return upgraded.value;
}

describe("cast list rules (REQ-STU-020, A-13, A-38)", () => {
  it("trims names and keeps their order", () => {
    expect(validateCast(["  Ada  ", "Grace"])).toEqual({ ok: true, value: ["Ada", "Grace"] });
  });

  it("accepts letters, digits, spaces, apostrophes, periods and hyphens", () => {
    expect(validateCast(["Mary O'Brien", "J. Smith-Jones", "Actor 2"]).ok).toBe(true);
  });

  it("refuses an empty name", () => {
    expect(validateCast(["   "])).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
  });

  it("refuses more than 20 names", () => {
    const names = Array.from({ length: 21 }, (_, i) => `Name ${i}`);
    expect(validateCast(names)).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(validateCast(names.slice(0, 20)).ok).toBe(true);
  });

  it("refuses a name longer than 60 characters and accepts exactly 60", () => {
    expect(validateCast(["a".repeat(61)]).ok).toBe(false);
    expect(validateCast(["a".repeat(60)]).ok).toBe(true);
  });

  it("refuses characters outside the allowed set", () => {
    for (const bad of ["<script>", "name@x", "tab\tname", "emoji \u{1F600}"]) {
      expect(validateCast([bad]).ok, bad).toBe(false);
    }
  });

  it("refuses duplicates that differ only by case", () => {
    expect(validateCast(["Ada", "ada"])).toMatchObject({
      ok: false,
      error: { code: "E_VALIDATION" },
    });
  });
});

describe("create project", () => {
  it("stores the project for a describer and records the owner session", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const session = await sessionFor(repo, true);
    const r = await createProject(deps(repo, storage), session, {
      title: "  Opening reel  ",
      cast: ["Ada"],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.title).toBe("Opening reel");
    expect(r.value.state).toBe("created");
    expect(r.value.cast).toEqual(["Ada"]);
    expect(r.value.videoKey).toBe(sourceKey(r.value.id));
    expect("ownerSessionId" in r.value).toBe(false);
    const stored = await repo.getProject(r.value.id);
    expect(stored?.ownerSessionId).toBe(session.id);
  });

  it("refuses a visitor with E_AUTH_INVITE and writes nothing", async () => {
    const repo = new MemoryRepository();
    const session = await sessionFor(repo, false);
    const r = await createProject(deps(repo, new FakeStorage()), session, { title: "Clip" });
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUTH_INVITE" } });
    expect(await repo.listProjects()).toEqual([]);
  });

  it("refuses an invalid cast list and writes nothing", async () => {
    const repo = new MemoryRepository();
    const session = await sessionFor(repo, true);
    const r = await createProject(deps(repo, new FakeStorage()), session, {
      title: "Clip",
      cast: ["x", "X"],
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    expect(await repo.listProjects()).toEqual([]);
  });
});

describe("list projects", () => {
  it("shows a session its own projects and published projects, but not another session's", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const stranger = await sessionFor(repo, true);
    const mine = await createProject(deps(repo, storage), owner, { title: "Mine" });
    const theirs = await createProject(deps(repo, storage), stranger, { title: "Theirs" });
    await repo.putProject({
      id: "f".repeat(32),
      title: "Published",
      videoKey: "published/clip.mp4",
      durationMs: 60_000,
      state: "exported",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    if (!mine.ok || !theirs.ok) throw new Error("setup failed");
    const list = await listProjects({ repo }, owner, {});
    expect(list.ok).toBe(true);
    if (!list.ok) return;
    const titles = list.value.projects.map((p) => p.title).sort();
    expect(titles).toEqual(["Mine", "Published"]);
    expect(list.value.projects.find((p) => p.title === "Mine")?.owned).toBe(true);
    expect(list.value.projects.find((p) => p.title === "Published")?.owned).toBe(false);
  });

  it("pages with a stable keyset cursor and reports the next cursor", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    for (let i = 0; i < 3; i++) {
      await createProject(deps(repo, storage), owner, { title: `Clip ${i}` });
    }
    const first = await listProjects({ repo }, owner, { limit: 2 });
    if (!first.ok) throw new Error("list failed");
    expect(first.value.projects).toHaveLength(2);
    expect(first.value.nextCursor).not.toBeNull();
    expect(first.value.nextCursor).not.toBe("2");
    const second = await listProjects({ repo }, owner, {
      limit: 2,
      cursor: first.value.nextCursor ?? undefined,
    });
    if (!second.ok) throw new Error("list failed");
    expect(second.value.projects).toHaveLength(1);
    expect(second.value.nextCursor).toBeNull();
    // The second page never repeats a row from the first, even with equal creation times.
    const ids = new Set(first.value.projects.map((p) => p.id));
    expect(second.value.projects.some((p) => ids.has(p.id))).toBe(false);
  });

  it("refuses a cursor that is not an encoded keyset", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    for (const cursor of ["-1", "2", "not-a-cursor"]) {
      const r = await listProjects({ repo }, owner, { cursor });
      expect(r).toMatchObject({ ok: false, error: { code: "E_VALIDATION" } });
    }
  });
});

describe("read project (second session)", () => {
  it("returns the project to its owner without the owner session id", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, new FakeStorage()), owner, { title: "Mine" });
    if (!created.ok) throw new Error("setup failed");
    const read = await readProject({ repo }, owner, created.value.id);
    expect(read.ok).toBe(true);
    if (read.ok) expect("ownerSessionId" in read.value.project).toBe(false);
  });

  it("names the scheduler error instead of a bare null schedule, and keeps the cues readable", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, new FakeStorage()), owner, { title: "Mine" });
    if (!created.ok) throw new Error("setup failed");
    const stored = await repo.getProject(created.value.id);
    if (!stored) throw new Error("setup failed");
    await repo.putProject({ ...stored, durationMs: 10_000 });
    // A speech span past the end of the clip, which the scheduler refuses.
    await repo.putTimeline(created.value.id, {
      version: 1,
      speech: [{ id: "sp1", start: 9_000, end: 12_000 }],
      readAloud: [],
      shots: [],
      corrections: [],
    });
    const read = await readProject({ repo }, owner, created.value.id);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.value.schedule).toBeNull();
    expect(read.value.scheduleError).toMatchObject({ code: "E_VALIDATION" });
    expect(read.value.cues).toEqual([]);
  });

  it("has no schedule error for a project that is not analyzed yet", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, new FakeStorage()), owner, { title: "Mine" });
    if (!created.ok) throw new Error("setup failed");
    const read = await readProject({ repo }, owner, created.value.id);
    expect(read.ok && read.value.schedule).toBeNull();
    expect(read.ok && read.value.scheduleError).toBeNull();
  });

  it("includes one stage record per stage, in pipeline order (booth design 6.1)", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, new FakeStorage()), owner, { title: "Mine" });
    if (!created.ok) throw new Error("setup failed");
    const read = await readProject({ repo, now: NOW }, owner, created.value.id);
    expect(read.ok && read.value.stages.map((s) => s.stage)).toEqual([
      "probe",
      "shots",
      "title-cards",
      "speech-map",
      "drafts",
      "critic",
      "measure",
      "schedule",
    ]);
  });

  it("gives a second describer E_NOT_FOUND for the first session's project", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    const other = await sessionFor(repo, true);
    const created = await createProject(deps(repo, new FakeStorage()), owner, { title: "Mine" });
    if (!created.ok) throw new Error("setup failed");
    expect(await readProject({ repo }, other, created.value.id)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });

  it("lets a visitor read a published project but not an owned one", async () => {
    const repo = new MemoryRepository();
    const visitor = await sessionFor(repo, false);
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, new FakeStorage()), owner, { title: "Mine" });
    if (!created.ok) throw new Error("setup failed");
    await repo.putProject({
      id: "e".repeat(32),
      title: "Demo",
      videoKey: "published/demo.mp4",
      durationMs: 1,
      state: "exported",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    expect((await readProject({ repo }, visitor, "e".repeat(32))).ok).toBe(true);
    expect(await readProject({ repo }, visitor, created.value.id)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });

  it("returns E_NOT_FOUND for an id that does not exist", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    expect(await readProject({ repo }, owner, "0".repeat(32))).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
});

describe("upload URL", () => {
  it("signs one PUT for the source key with a 300 second expiry", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    const r = await requestUpload({ repo, storage }, owner, created.value.id, {
      contentType: "video/mp4",
      sizeBytes: 1024,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.expiresInSeconds).toBe(300);
    expect(r.value.key).toBe(sourceKey(created.value.id));
    expect(storage.presigned).toEqual([
      {
        key: sourceKey(created.value.id),
        contentType: "video/mp4",
        sizeBytes: 1024,
        expiresInSeconds: 300,
      },
    ]);
  });

  it("refuses a visitor before signing anything", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    const visitor = await sessionFor(repo, false);
    const r = await requestUpload({ repo, storage }, visitor, created.value.id, {
      contentType: "video/mp4",
      sizeBytes: 1,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_AUTH_INVITE" } });
    expect(storage.presigned).toEqual([]);
  });

  it("gives a second describer E_NOT_FOUND and signs nothing", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const other = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    const r = await requestUpload({ repo, storage }, other, created.value.id, {
      contentType: "video/mp4",
      sizeBytes: 1,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "E_NOT_FOUND" } });
    expect(storage.presigned).toEqual([]);
  });
});

describe("delete project", () => {
  it("removes the stored objects and the records for the owner", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    const removed = await deleteProject({ repo, storage }, owner, created.value.id);
    expect(removed).toEqual({ ok: true, value: null });
    expect(storage.deleted).toEqual(projectPrefixes(created.value.id));
    expect(await repo.getProject(created.value.id)).toBeNull();
  });

  it("removes the audio, keyframes, frames and description cache the worker wrote, and nothing of another project", async () => {
    const repo = new MemoryRepository();
    const storage = new KeyedStorage();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    const id = created.value.id;
    const otherId = "f".repeat(32);
    const hash = "a".repeat(64);
    storage.keys.add(sourceKey(id));
    storage.keys.add(`projects/${id}/exports/export.vtt`);
    storage.keys.add(`audio/${id}/cue-1/${hash}.mp3`);
    storage.keys.add(`keyframes/${id}/shot-1.jpg`);
    storage.keys.add(`frames/${id}/card-1.jpg`);
    storage.keys.add(`cache/${id}/descriptions/${hash}.json`);
    // The worker run output holds cue text and title-card text (audit finding 16).
    storage.keys.add(`artifacts/${id}.json`);
    const otherAudio = `audio/${otherId}/cue-1/${hash}.mp3`;
    storage.keys.add(otherAudio);

    const removed = await deleteProject({ repo, storage }, owner, id);
    expect(removed).toEqual({ ok: true, value: null });
    expect([...storage.keys]).toEqual([otherAudio]);
  });

  it("keeps the project record when S3 answers a delete with a failed key, so the delete can be repeated", async () => {
    const repo = new MemoryRepository();
    const owner = await sessionFor(repo, true);
    const client = {
      async send(command: unknown): Promise<unknown> {
        if (command instanceof ListObjectsV2Command) {
          return { Contents: [{ Key: "projects/x/source" }], IsTruncated: false };
        }
        if (command instanceof DeleteObjectsCommand) {
          return { Errors: [{ Key: "projects/x/source", Code: "AccessDenied" }] };
        }
        throw new Error("unexpected S3 command");
      },
    } as unknown as S3Client;
    const storage = s3Storage(client, "bucket");
    const created = await createProject({ ...deps(repo, new FakeStorage()), storage }, owner, {
      title: "Clip",
    });
    if (!created.ok) throw new Error("setup failed");
    await expect(deleteProject({ repo, storage }, owner, created.value.id)).rejects.toThrow(
      "S3 kept 1 object(s)",
    );
    expect(await repo.getProject(created.value.id)).not.toBeNull();
  });

  it("returns E_NOT_FOUND for a second describer and leaves the project and storage alone", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const other = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    expect(await deleteProject({ repo, storage }, other, created.value.id)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
    expect(storage.deleted).toEqual([]);
    expect(await repo.getProject(created.value.id)).not.toBeNull();
  });

  it("refuses to delete a published project, which has no owner", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    await repo.putProject({
      id: "d".repeat(32),
      title: "Demo",
      videoKey: "published/demo.mp4",
      durationMs: 1,
      state: "exported",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    expect(await deleteProject({ repo, storage }, owner, "d".repeat(32))).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
    expect(await repo.getProject("d".repeat(32))).not.toBeNull();
  });

  it("refuses to delete while an analysis run is active (409) and touches nothing", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    const at = NOW.toISOString();
    await repo.putRun(created.value.id, {
      active: true,
      cancelRequested: false,
      startedAt: at,
      updatedAt: at,
    });
    expect(await deleteProject({ repo, storage, now: NOW }, owner, created.value.id)).toMatchObject(
      {
        ok: false,
        error: { code: "E_STATE_ILLEGAL_TRANSITION" },
      },
    );
    expect(storage.deleted).toEqual([]);
    expect(await repo.getProject(created.value.id)).not.toBeNull();
  });

  it("a run with no write for 900 seconds has ended, so it no longer blocks the delete (N-11)", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    const stale = new Date(NOW.getTime() - 901_000).toISOString();
    await repo.putRun(created.value.id, {
      active: true,
      cancelRequested: false,
      startedAt: stale,
      updatedAt: stale,
    });
    const removed = await deleteProject({ repo, storage, now: NOW }, owner, created.value.id);
    expect(removed).toMatchObject({ ok: true });
    expect(await repo.getProject(created.value.id)).toBeNull();
  });

  it("answers E_NOT_FOUND on a repeated delete", async () => {
    const repo = new MemoryRepository();
    const storage = new FakeStorage();
    const owner = await sessionFor(repo, true);
    const created = await createProject(deps(repo, storage), owner, { title: "Clip" });
    if (!created.ok) throw new Error("setup failed");
    await deleteProject({ repo, storage }, owner, created.value.id);
    expect(await deleteProject({ repo, storage }, owner, created.value.id)).toMatchObject({
      ok: false,
      error: { code: "E_NOT_FOUND" },
    });
  });
});

describe("client file check before upload (AC-LIST-1)", () => {
  it("accepts an MP4 or WebM file of 1 byte to 500 MB", () => {
    expect(fileProblem({ type: "video/mp4", size: 1 })).toBeNull();
    expect(fileProblem({ type: "video/webm", size: MAX_UPLOAD_BYTES })).toBeNull();
  });

  it("names the rule that failed for a wrong type, an empty file and an oversize file", () => {
    expect(fileProblem({ type: "image/png", size: 10 })).toBe(
      "The file must be an MP4 or WebM video.",
    );
    expect(fileProblem({ type: "video/mp4", size: 0 })).toBe("The file is empty.");
    expect(fileProblem({ type: "video/mp4", size: MAX_UPLOAD_BYTES + 1 })).toBe(
      "The file must be 500 MB or smaller.",
    );
  });
});

describe("request bounds (booth design 6.2)", () => {
  it("accepts a title of 1 to 120 characters and refuses 0 or 121", () => {
    expect(createProjectSchema.safeParse({ title: "a" }).success).toBe(true);
    expect(createProjectSchema.safeParse({ title: "a".repeat(120) }).success).toBe(true);
    expect(createProjectSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(createProjectSchema.safeParse({ title: "a".repeat(121) }).success).toBe(false);
  });

  it("refuses an unknown field, including a client actor", () => {
    expect(createProjectSchema.safeParse({ title: "a", actor: "visitor:000000" }).success).toBe(
      false,
    );
  });

  it("allows only video/mp4 and video/webm, and sizes from 1 byte to 500 MB", () => {
    expect(uploadUrlSchema.safeParse({ contentType: "video/mp4", sizeBytes: 1 }).success).toBe(
      true,
    );
    expect(
      uploadUrlSchema.safeParse({ contentType: "video/webm", sizeBytes: MAX_UPLOAD_BYTES }).success,
    ).toBe(true);
    expect(
      uploadUrlSchema.safeParse({ contentType: "video/quicktime", sizeBytes: 1 }).success,
    ).toBe(false);
    expect(uploadUrlSchema.safeParse({ contentType: "video/mp4", sizeBytes: 0 }).success).toBe(
      false,
    );
    expect(
      uploadUrlSchema.safeParse({ contentType: "video/mp4", sizeBytes: MAX_UPLOAD_BYTES + 1 })
        .success,
    ).toBe(false);
    expect(uploadUrlSchema.safeParse({ contentType: "video/mp4", sizeBytes: 1.5 }).success).toBe(
      false,
    );
  });
});

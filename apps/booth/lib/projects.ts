import { randomBytes } from "node:crypto";
import type { Cue, ErrorCode, Project, Result, Schedule, Session } from "@ghost-narrator/core";
import { schedule } from "@ghost-narrator/core";
import { authorizeProject, err, ok } from "@ghost-narrator/core";
import type { BoothRepository } from "./repository/types";
import type { ObjectStorage } from "./storage";
import { UPLOAD_URL_SECONDS } from "./storage";
import { scheduleInput } from "./schedule";
import { settleStaleRun, stageRecords } from "./analysis";
import type { StageRecord } from "@ghost-narrator/worker";
import { EMPTY_TIMELINE } from "./repository/types";
import type { Timeline } from "./repository/types";

/** Largest upload accepted (REQ-ING-003, Assumption A-37): 500 MB. */
export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

export const UPLOAD_CONTENT_TYPES = ["video/mp4", "video/webm"] as const;

/** Cast list bounds (REQ-STU-020, Assumption A-38). */
export const CAST_MAX_NAMES = 20;
export const CAST_NAME_MAX_CHARS = 60;

/** Letters, digits, spaces, apostrophes, periods and hyphens (Assumption A-13). */
const CAST_NAME_PATTERN = /^[\p{L}\p{N} '.-]+$/u;

/** Page size for project lists (booth design 6.2). */
export const PROJECT_PAGE_DEFAULT = 50;
export const PROJECT_PAGE_MAX = 100;

export interface ProjectDeps {
  repo: BoothRepository;
  storage: ObjectStorage;
  now: Date;
  newId(): string;
}

/** A project as the browser may see it. The owner's session id is never sent. */
export type PublicProject = Omit<Project, "ownerSessionId">;

export function publicProject(project: Project): PublicProject {
  const copy: Partial<Project> = { ...project };
  delete copy.ownerSessionId;
  return copy as PublicProject;
}

/** The storage key of a project's source video. */
export function projectPrefix(projectId: string): string {
  return `projects/${projectId}/`;
}

/**
 * Every prefix that holds objects for one project. The Booth writes the source video and exports under
 * `projects/`. The cue measurer writes rendered audio under `audio/`. The worker writes keyframes,
 * title-card frames, cached descriptions and the run output under `keyframes/`, `frames/`, `cache/`
 * and `artifacts/`. Deleting a
 * project removes all of them (REQ-SEC-010).
 */
export function projectPrefixes(projectId: string): string[] {
  return [
    projectPrefix(projectId),
    `audio/${projectId}/`,
    `keyframes/${projectId}/`,
    `frames/${projectId}/`,
    `cache/${projectId}/`,
    // The worker keeps the run output, including cue text and title-card text, in one object.
    `artifacts/${projectId}.json`,
  ];
}

export function sourceKey(projectId: string): string {
  return `${projectPrefix(projectId)}source`;
}

/** A 128-bit random id as 32 lowercase hex characters (booth design 6.1: random, not counters). */
export function newProjectId(): string {
  return randomBytes(16).toString("hex");
}

export const PROJECT_ID_PATTERN = /^[0-9a-f]{32}$/;

/**
 * Validate and normalize the cast list (REQ-STU-020, A-13, A-38). Each name is trimmed. Empty
 * names, names over 60 characters, characters outside the allowed set, and case-insensitive
 * duplicates are refused.
 */
export function validateCast(names: readonly string[]): Result<string[]> {
  if (names.length > CAST_MAX_NAMES) {
    return err("E_VALIDATION", `A cast list holds at most ${CAST_MAX_NAMES} names.`);
  }
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of names) {
    const name = raw.trim();
    if (name === "") return err("E_VALIDATION", "A cast name must not be empty.");
    if ([...name].length > CAST_NAME_MAX_CHARS) {
      return err("E_VALIDATION", `A cast name is longer than ${CAST_NAME_MAX_CHARS} characters.`);
    }
    if (!CAST_NAME_PATTERN.test(name)) {
      return err("E_VALIDATION", "A cast name has a character that is not allowed.");
    }
    const key = name.toLocaleLowerCase("en-US");
    if (seen.has(key)) return err("E_VALIDATION", "Cast names must be unique.");
    seen.add(key);
    cleaned.push(name);
  }
  return ok(cleaned);
}

/** Create a project for a describer session. Visitors get `E_AUTH_INVITE` (N-12). */
export async function createProject(
  deps: ProjectDeps,
  session: Session,
  input: { title: string; cast?: readonly string[] | undefined },
): Promise<Result<PublicProject>> {
  if (session.class !== "describer") {
    return err("E_AUTH_INVITE", "Enter the invite code to make changes.");
  }
  const cast = input.cast === undefined ? ok<string[]>([]) : validateCast(input.cast);
  if (!cast.ok) return cast;
  const id = deps.newId();
  const project: Project = {
    id,
    title: input.title.trim(),
    videoKey: sourceKey(id),
    durationMs: 0,
    state: "created",
    createdAt: deps.now.toISOString(),
    ownerSessionId: session.id,
    ...(cast.value.length > 0 ? { cast: cast.value } : {}),
  };
  await deps.repo.putProject(project);
  return ok(publicProject(project));
}

export interface ProjectListItem {
  id: string;
  title: string;
  state: Project["state"];
  clipLengthMs: number;
  owned: boolean;
}

/** A keyset cursor names the last row of the previous page, so inserts cannot shift a page. */
interface ProjectCursor {
  createdAt: string;
  id: string;
}

/** Newest first, with the id as a stable tie-break for equal creation times. */
function compareProjects(a: ProjectCursor, b: ProjectCursor): number {
  if (a.createdAt < b.createdAt) return 1;
  if (a.createdAt > b.createdAt) return -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function encodeProjectCursor(cursor: ProjectCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeProjectCursor(value: string): ProjectCursor | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const { createdAt, id } = parsed as Record<string, unknown>;
    if (typeof createdAt !== "string" || typeof id !== "string") return null;
    if (!PROJECT_ID_PATTERN.test(id) || Number.isNaN(Date.parse(createdAt))) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

/**
 * Projects this session may read: its own, and published or demo projects (which have no owner).
 * Newest first. The cursor is an opaque keyset (`createdAt,id`) so a concurrent create/delete or a
 * `createdAt` tie cannot duplicate or skip a row across pages (BUG-015).
 */
export async function listProjects(
  deps: Pick<ProjectDeps, "repo">,
  session: Session,
  page: { cursor?: string | undefined; limit?: number | undefined },
): Promise<Result<{ projects: ProjectListItem[]; nextCursor: string | null }>> {
  const limit = page.limit ?? PROJECT_PAGE_DEFAULT;
  const cursor = page.cursor === undefined ? null : decodeProjectCursor(page.cursor);
  if (page.cursor !== undefined && cursor === null) {
    return err("E_VALIDATION", "The cursor is not valid.");
  }
  const visible = (await deps.repo.listProjects())
    .filter((p) => p.ownerSessionId === undefined || p.ownerSessionId === session.id)
    .sort(compareProjects);
  const after = cursor === null ? visible : visible.filter((p) => compareProjects(p, cursor) > 0);
  const slice = after.slice(0, limit);
  const last = slice[slice.length - 1];
  const nextCursor =
    last !== undefined && after.length > slice.length
      ? encodeProjectCursor({ createdAt: last.createdAt, id: last.id })
      : null;
  return ok({
    projects: slice.map((p) => ({
      id: p.id,
      title: p.title,
      state: p.state,
      clipLengthMs: p.durationMs,
      owned: p.ownerSessionId === session.id,
    })),
    nextCursor,
  });
}

/**
 * Read one project for the studio: its cues, its timeline, the schedule the core scheduler gives for
 * them, and a short-lived link to the video when it is stored. Non-owners get E_NOT_FOUND (REQ-SEC-018).
 * The schedule is null when the project has no duration yet (not analyzed). When the scheduler
 * refuses the stored input, the schedule is null too and `scheduleError` says why, so the studio
 * can tell a broken schedule from a project that is not analyzed. The cues stay readable, so a
 * person can still fix them.
 */
export async function readProject(
  deps: Pick<ProjectDeps, "repo"> & { storage?: ObjectStorage | undefined; now?: Date | undefined },
  session: Session,
  projectId: string,
): Promise<
  Result<{
    project: PublicProject;
    cues: Cue[];
    timeline: Timeline;
    schedule: Schedule | null;
    /** Set when the scheduler refused the stored input. Null otherwise. */
    scheduleError: { code: ErrorCode; message: string } | null;
    /** One record per analysis stage, in pipeline order (booth design 6.1). */
    stages: StageRecord[];
    videoUrl: string | null;
    /** Cues whose text holds a listed instruction phrase (REQ-SEC-023). The text is unchanged. */
    instructionFlaggedCueIds: string[];
  }>
> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "read");
  if (!auth.ok) return auth;
  const cues = await deps.repo.listCues(projectId);
  const stages = stageRecords(
    projectId,
    await deps.repo.getStages(projectId),
    (deps.now ?? new Date()).toISOString(),
  );
  const flags = await deps.repo.listFlags(projectId);
  const instructionFlaggedCueIds = [
    ...new Set(flags.filter((f) => f.reason === "instruction-phrase").map((f) => f.cueId)),
  ];
  const timeline = (await deps.repo.getTimeline(projectId)) ?? EMPTY_TIMELINE;
  const scheduled =
    auth.value.durationMs > 0
      ? schedule(scheduleInput(auth.value.durationMs, timeline, cues))
      : null;
  const videoUrl =
    deps.storage && (await deps.storage.exists(auth.value.videoKey))
      ? await deps.storage.presignDownload(auth.value.videoKey, UPLOAD_URL_SECONDS)
      : null;
  return ok({
    project: publicProject(auth.value),
    cues,
    timeline,
    schedule: scheduled && scheduled.ok ? scheduled.value : null,
    scheduleError:
      scheduled && !scheduled.ok
        ? { code: scheduled.error.code, message: scheduled.error.message }
        : null,
    stages,
    videoUrl,
    instructionFlaggedCueIds,
  });
}

/** Presigned PUT for the source video of an owned project (REQ-SEC-006). */
export async function requestUpload(
  deps: Pick<ProjectDeps, "repo" | "storage">,
  session: Session,
  projectId: string,
  input: { contentType: string; sizeBytes: number },
): Promise<Result<{ url: string; key: string; expiresInSeconds: number }>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  const key = sourceKey(projectId);
  const url = await deps.storage.presignUpload({
    key,
    contentType: input.contentType,
    sizeBytes: input.sizeBytes,
    expiresInSeconds: UPLOAD_URL_SECONDS,
  });
  return ok({ url, key, expiresInSeconds: UPLOAD_URL_SECONDS });
}

/**
 * The schedule for a project as it is stored now, with the same rule as readProject: null when the
 * project has no duration yet. Cue changes return it so the studio gets the new placement (booth design 6.1).
 */
export async function storedSchedule(
  repo: BoothRepository,
  projectId: string,
): Promise<Schedule | null> {
  const project = await repo.getProject(projectId);
  if (!project || project.durationMs <= 0) return null;
  const cues = await repo.listCues(projectId);
  const timeline = (await repo.getTimeline(projectId)) ?? EMPTY_TIMELINE;
  const scheduled = schedule(scheduleInput(project.durationMs, timeline, cues));
  return scheduled.ok ? scheduled.value : null;
}

/**
 * Delete an owned project. Published and demo projects have no owner, so they answer `E_NOT_FOUND`.
 * Storage goes first, one prefix at a time: if a delete fails, the project record stays and the
 * delete can be repeated.
 */
export async function deleteProject(
  deps: Pick<ProjectDeps, "repo" | "storage"> & { now?: Date | undefined },
  session: Session,
  projectId: string,
): Promise<Result<null>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  // A run with no write for 900 seconds has ended (N-11), so it no longer blocks the delete.
  const run = await settleStaleRun({ repo: deps.repo, now: deps.now ?? new Date() }, projectId);
  if (run?.active) {
    return err(
      "E_STATE_ILLEGAL_TRANSITION",
      "Cancel the analysis run before deleting this project.",
    );
  }
  for (const prefix of projectPrefixes(projectId)) {
    await deps.storage.deletePrefix(prefix);
  }
  await deps.repo.deleteProject(projectId);
  return ok(null);
}

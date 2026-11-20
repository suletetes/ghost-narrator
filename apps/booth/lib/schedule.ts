import type {
  Result,
  Schedule,
  SchedulerInput,
  Session,
  SpeechCorrectionInput,
} from "@ghost-narrator/core";
import { applySpeechCorrections, authorizeProject, err, ok, schedule } from "@ghost-narrator/core";
import type { IdentifiedSpeechSpan } from "@ghost-narrator/core";
import { MAX_SHORTENED_DRAFTS } from "@ghost-narrator/worker/src/drafter/critic";
import { SCHEDULE_MAX_CUES } from "./limits";
import { scheduleInputFrom } from "./schedule-input";
import { WRITES_PER_MINUTE } from "./transition";
import { EMPTY_TIMELINE, VersionConflictError } from "./repository/types";
import type { BoothRepository, StoredCue, Timeline } from "./repository/types";
import { auditActorLabel } from "./session";

/** Speech spans per request (booth design 6.2: at most 500). */
export const SPEECH_MAX_SPANS = 500;

export interface ScheduleDeps {
  repo: BoothRepository;
  now: Date;
  newId: () => string;
}

/** The scheduler input for one project. Speech, read-aloud blocks and shots come from the timeline. */
export function scheduleInput(
  durationMs: number,
  timeline: Timeline,
  cues: StoredCue[],
): SchedulerInput {
  return scheduleInputFrom(durationMs, timeline, cues);
}

/**
 * Runs the core scheduler on the server (booth design 3). The browser runs the same function for
 * instant feedback, and the server result is the one that is saved or exported (REQ-STU-003).
 */
export async function runSchedule(
  deps: Pick<ScheduleDeps, "repo">,
  session: Session,
  projectId: string,
): Promise<Result<Schedule>> {
  const project = await deps.repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  const cues = await deps.repo.listCues(projectId);
  if (cues.length > SCHEDULE_MAX_CUES) {
    return err("E_VALIDATION", `A schedule runs for at most ${SCHEDULE_MAX_CUES} cues.`);
  }
  const timeline = (await deps.repo.getTimeline(projectId)) ?? EMPTY_TIMELINE;
  return schedule(scheduleInput(auth.value.durationMs, timeline, cues));
}

export interface SpeechEdit {
  version: number;
  spans: Array<{ id?: string | undefined; start: number; end: number }>;
}

/**
 * Replaces the speech map with the submitted spans (REQ-SPC-005). Each change becomes one
 * correction with an actor and a time (REQ-AUD-006). Unknown span ids, duplicate ids and a stale
 * version are refused. A submission with no change writes nothing.
 */
export async function editSpeech(
  deps: ScheduleDeps,
  session: Session,
  projectId: string,
  edit: SpeechEdit,
): Promise<Result<{ speech: IdentifiedSpeechSpan[]; schedule: Schedule; version: number }>> {
  const { repo } = deps;
  const project = await repo.getProject(projectId);
  const auth = authorizeProject(session, project, "mutate");
  if (!auth.ok) return auth;
  // Validate the shape before claiming a write slot (O3): an oversized span list is malformed, not a
  // write, so it must not spend the caller's quota.
  if (edit.spans.length > SPEECH_MAX_SPANS) {
    return err("E_VALIDATION", `At most ${SPEECH_MAX_SPANS} speech spans.`);
  }
  if (
    !(await repo.claimCounter(
      `WRITE#${session.id}#${deps.now.toISOString().slice(0, 16)}`,
      WRITES_PER_MINUTE,
    ))
  ) {
    return err("E_RATE_LIMITED", "Too many requests. Wait a minute.");
  }
  const timeline = (await repo.getTimeline(projectId)) ?? EMPTY_TIMELINE;
  if (edit.version !== timeline.version) {
    return err(
      "E_VERSION_CONFLICT",
      "The speech map changed since you read it. Reload and try again.",
    );
  }

  const previous = new Map(timeline.speech.map((s) => [s.id, s] as const));
  const seen = new Set<string>();
  const ops: SpeechCorrectionInput[] = [];
  const at = deps.now.toISOString();
  const actorResult = auditActorLabel(session);
  if (!actorResult.ok) return actorResult;
  const actor = actorResult.value;
  const keep = new Set<string>();
  for (const span of edit.spans) {
    if (span.id !== undefined) {
      if (seen.has(span.id)) return err("E_VALIDATION", "Each speech span id must be unique.");
      seen.add(span.id);
      const before = previous.get(span.id);
      if (!before) return err("E_VALIDATION", "A speech span id is not part of this project.");
      keep.add(span.id);
      if (before.start !== span.start || before.end !== span.end) {
        ops.push({
          id: deps.newId(),
          spanId: span.id,
          op: "resize",
          span: { start: span.start, end: span.end },
          actor,
          at,
        });
      }
    } else {
      const spanId = deps.newId();
      ops.push({
        id: deps.newId(),
        spanId,
        op: "add",
        span: { start: span.start, end: span.end },
        actor,
        at,
      });
    }
  }
  for (const id of previous.keys()) {
    if (!keep.has(id)) ops.push({ id: deps.newId(), spanId: id, op: "remove", actor, at });
  }
  if (ops.length === 0) {
    const current = await runSchedule({ repo }, session, projectId);
    if (!current.ok) return current;
    return ok({ speech: timeline.speech, schedule: current.value, version: timeline.version });
  }

  const applied = applySpeechCorrections(timeline.speech, ops, project?.durationMs ?? 0);
  if (!applied.ok) return applied;
  const next: Timeline = {
    ...timeline,
    version: timeline.version + 1,
    speech: applied.value.spans,
    corrections: [...timeline.corrections, ...applied.value.records],
  };
  try {
    await repo.writeTimeline(projectId, next, timeline.version);
  } catch (error) {
    if (error instanceof VersionConflictError) {
      return err(
        "E_VERSION_CONFLICT",
        "The speech map changed since you read it. Reload and try again.",
      );
    }
    throw error;
  }
  const current = await runSchedule({ repo }, session, projectId);
  if (!current.ok) return current;
  return ok({ speech: next.speech, schedule: current.value, version: next.version });
}

/**
 * Critic shortening is capped at two shortened drafts per cue (A-08, REQ-CRT-003). Returns true
 * when another shortened draft of `originalId` may be made.
 */
export function mayShorten(cues: readonly StoredCue[], originalId: string): boolean {
  const drafts = cues.filter((c) => c.replacesCueId === originalId).length;
  return drafts < MAX_SHORTENED_DRAFTS;
}

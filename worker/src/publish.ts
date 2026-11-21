import type {
  Cue,
  IdentifiedSpeechSpan,
  ReadAloud,
  Shot,
  SpeechCorrection,
} from "../../core/src/index";
import { instructionPhrasesIn } from "../../core/src/instruction-text";
import { err, ok, type Result } from "../../core/src/result";
import type { Artifacts } from "./artifacts";

/**
 * Writes the analysis output that the studio reads into the Booth table (T-025): cues, the
 * timeline (shots, read-aloud blocks and the speech map). The shapes match
 * apps/booth/lib/repository/types.ts. The Booth type cannot be imported here, so the shape is
 * repeated and kept in step by hand.
 *
 * Limits, on purpose:
 * - A cue is written only when it is measured and its id is new. A shot retry replaces the shot's
 *   stored draft, if no person has changed it. A cue that a person has changed is never overwritten.
 * - When the stored speech map has corrections from a person, the stored speech spans stay, so
 *   those corrections still apply. Only the shots and read-aloud blocks refresh.
 */

/** Timeline record as the Booth stores it. */
export interface BoothTimeline {
  version: number;
  speech: IdentifiedSpeechSpan[];
  readAloud: ReadAloud[];
  shots: Shot[];
  corrections: SpeechCorrection[];
}

/**
 * A cue as the Booth stores it: the core cue with a version.
 *
 * `attempt` is the id of the analysis run that drafted the cue. The Booth sends a new `attempt` on
 * every analysis run (`attempt` in the event, apps/booth/lib/analysis.ts). A redraft comes from a
 * new attempt. Cues written before this field existed have no `attempt`.
 */
export type BoothCue = Cue & { version: number; attempt?: string };

/**
 * A flag record as the Booth stores it (apps/booth/lib/repository/types.ts FlagRecord). The worker
 * writes one when a cue it stores contains a listed instruction phrase (REQ-SEC-023, audit finding
 * 10). The flag never changes the cue status, and the text stays as written.
 */
export interface BoothFlag {
  id: string;
  cueId: string;
  action: "flag";
  actor: "system:instruction-check";
  at: string;
  from: Cue["status"];
  to: Cue["status"];
  reason: "instruction-phrase";
}

/**
 * The flag for a cue whose text contains a listed phrase, or null. The id comes from the cue id, so
 * a redelivered event replaces the flag instead of adding a second one.
 */
export function instructionFlagFor(cue: BoothCue, at: string): BoothFlag | null {
  if (instructionPhrasesIn(cue.text).length === 0) return null;
  // This flag annotates a cue as stored, it does not record a status transition: the worker never
  // changes the cue's status. The Booth FlagRecord requires both fields, so from and to are both the
  // cue's current status by design (BUG-034).
  return {
    id: `instruction-${cue.id}`,
    cueId: cue.id,
    action: "flag",
    actor: "system:instruction-check",
    at,
    from: cue.status,
    to: cue.status,
    reason: "instruction-phrase",
  };
}

/**
 * Lookup key of a root draft cue: the shot it drafts. A retry that drafts a shot again gets a new
 * cue id, so the id check alone would write a second cue for the same shot (V-3). The stored draft
 * under this key is then compared by attempt (see `publishArtifacts`). Shortened drafts (with
 * `replacesCueId`) have no key and are never gated by it.
 */
export function draftKey(cue: Pick<Cue, "shotId" | "source" | "replacesCueId">): string | null {
  if (cue.source !== "shot" || cue.replacesCueId !== undefined) return null;
  return `shot:${cue.shotId}`;
}

/** The writes this step makes. The DynamoDB adapter implements it (worker/src/repository.ts). */
export interface BoothPublisher {
  listCueIds(projectId: string): Promise<Set<string>>;
  /** The root draft cues already stored, keyed by their idempotency key (see `draftKey`). */
  listDrafts(projectId: string): Promise<Map<string, BoothCue>>;
  putCue(projectId: string, cue: BoothCue): Promise<void>;
  /**
   * Replaces a stored draft only while it still has `storedVersion`. Returns false when a person
   * has written the cue since the worker read it. The Booth bumps the version on every write.
   */
  replaceDraft(projectId: string, cue: BoothCue, storedVersion: number): Promise<boolean>;
  /** Every stored cue, so an approved title-card cue keeps its read-aloud block. */
  listCues(projectId: string): Promise<BoothCue[]>;
  /** Stores a flag record (apps/booth/lib/repository/types.ts FlagRecord). Same id: replaced. */
  putFlag(projectId: string, flag: BoothFlag): Promise<void>;
  getTimeline(projectId: string): Promise<BoothTimeline | null>;
  /**
   * Writes the timeline only when the stored version is still `priorVersion` (null: none stored).
   * Returns false when a person changed it since the read (REQ-SPC-005), so the caller reads again.
   */
  putTimeline(
    projectId: string,
    timeline: BoothTimeline,
    priorVersion: number | null,
  ): Promise<boolean>;
}

/** How many times the timeline is read and written again after a person changed it mid-write. */
export const TIMELINE_WRITE_ATTEMPTS = 3;

/** Bounded attempts for one publish step after a transient Booth write failure. */
export const PUBLISH_ATTEMPTS = 3;

export interface PublishResult {
  cuesWritten: number;
  timelineWritten: boolean;
}

/**
 * A stored draft that nobody has touched since the worker wrote it. Every Booth write bumps the
 * version, so only such a draft may be replaced by a shot retry (V-7).
 */
function isUntouchedDraft(cue: BoothCue): boolean {
  return cue.status === "draft" && cue.version === 1;
}

/** Copies the fields the Booth cue has. Worker-only fields (critic findings) are not stored. */
function boothCueFrom(cue: Cue, attempt: string | undefined): BoothCue {
  return {
    id: cue.id,
    shotId: cue.shotId,
    text: cue.text,
    anchor: cue.anchor,
    duration: cue.duration,
    status: cue.status,
    confidence: cue.confidence,
    ...(cue.source === undefined ? {} : { source: cue.source }),
    ...(cue.measuredHash === undefined ? {} : { measuredHash: cue.measuredHash }),
    ...(cue.replacesCueId === undefined ? {} : { replacesCueId: cue.replacesCueId }),
    ...(cue.provenance === undefined ? {} : { provenance: cue.provenance }),
    ...(attempt === undefined ? {} : { attempt }),
    version: 1,
  };
}

/**
 * Publishes the artifacts of one run. `newId` makes ids for speech spans that are written fresh.
 * `attempt` is the analysis run's id from the Booth (see `BoothCue`). Returns how many cues and
 * whether the timeline were written.
 */
export async function publishArtifacts(
  publisher: BoothPublisher,
  projectId: string,
  artifacts: Artifacts,
  newId: () => string,
  attempt?: string,
  now: () => string = () => new Date().toISOString(),
): Promise<PublishResult> {
  const existing = await publisher.listCueIds(projectId);
  const drafts = await publisher.listDrafts(projectId);
  const storedCues = await publisher.listCues(projectId);
  const retired = new Set(artifacts.retiredCueIds ?? []);
  for (const stored of storedCues) {
    if (retired.has(stored.id) && (stored.status === "approved" || stored.status === "extended")) {
      // OCR changed or lost the card on a retry. Reject the old reading in the Booth store so it
      // cannot be scheduled with stale text, and so its block is not kept beside the new one.
      await publisher.putCue(projectId, {
        ...stored,
        status: "rejected",
        version: stored.version + 1,
      });
    }
  }
  let cuesWritten = 0;
  for (const cue of artifacts.cues) {
    if (cue.duration === undefined || existing.has(cue.id)) continue;
    const key = draftKey(cue);
    const stored = key === null ? undefined : drafts.get(key);
    // The same attempt already drafted this shot (a redelivered event): nothing to write (V-3).
    if (stored !== undefined && attempt !== undefined && stored.attempt === attempt) continue;
    // A redraft from a new attempt is stored even when a person has changed the shot's draft, so
    // the redraft is not dropped (V-3b). Without attempts, a changed draft is left as it is.
    const newAttempt = attempt !== undefined && stored?.attempt !== attempt;
    if (stored !== undefined && !isUntouchedDraft(stored) && !newAttempt) continue;
    // A shot retry replaces the shot's untouched draft, keeping its stored id, so the shot keeps
    // one cue. A changed draft that a redraft leaves in place keeps its cue, and the redraft is
    // added as a new cue.
    const replaces = stored !== undefined && isUntouchedDraft(stored);
    const written = boothCueFrom(
      { ...cue, id: replaces ? stored.id : cue.id, duration: cue.duration },
      attempt,
    );
    if (!replaces) {
      await publisher.putCue(projectId, written);
    } else if (!(await publisher.replaceDraft(projectId, written, stored.version))) {
      continue;
    }
    if (key !== null) drafts.set(key, written);
    cuesWritten += 1;
    const flag = instructionFlagFor(written, now());
    if (flag !== null) await publisher.putFlag(projectId, flag);
  }

  const hasTimelineOutput =
    artifacts.shots.length > 0 || artifacts.speech.length > 0 || artifacts.cards.length > 0;
  if (!hasTimelineOutput) return { cuesWritten, timelineWritten: false };

  // An approved or extended title-card cue keeps its block, even when a rerun no longer finds the
  // card, so the scheduler never meets a card cue without its block.
  const keptCardIds = new Set(
    storedCues
      .filter(
        (c) =>
          !retired.has(c.id) &&
          c.source === "title-card" &&
          (c.status === "approved" || c.status === "extended"),
      )
      .map((c) => c.id),
  );
  for (let tries = 0; tries < TIMELINE_WRITE_ATTEMPTS; tries++) {
    const prior = await publisher.getTimeline(projectId);
    const keepPersonEdits = prior !== null && prior.corrections.length > 0;
    const speech: IdentifiedSpeechSpan[] =
      keepPersonEdits && prior !== null
        ? prior.speech
        : artifacts.speech.map((span) => ({ id: newId(), start: span.start, end: span.end }));
    const readAloud = artifacts.cards.map((card) => card.readAloud);
    for (const block of prior?.readAloud ?? []) {
      // An approved card cue whose OCR text changed on a retry keeps its id in the Booth even though
      // the retry wrote a new cue and block. Keeping both blocks would overlap and fail schedule
      // validation, so a stale block that overlaps a current one is dropped.
      const overlapsCurrent = readAloud.some(
        (b) => b.id === block.id || (b.start < block.end && block.start < b.end),
      );
      if (keptCardIds.has(block.id) && !overlapsCurrent) {
        readAloud.push(block);
      }
    }
    readAloud.sort((a, b) => a.start - b.start);
    const timeline: BoothTimeline = {
      version: (prior?.version ?? 0) + 1,
      speech,
      readAloud,
      shots: artifacts.shots,
      corrections: prior?.corrections ?? [],
    };
    if (await publisher.putTimeline(projectId, timeline, prior?.version ?? null)) {
      return { cuesWritten, timelineWritten: true };
    }
  }
  // A person kept changing the timeline. Their version stands, and the run's cues are kept.
  return { cuesWritten, timelineWritten: false };
}

/**
 * Publishes with a bounded retry and returns a coded Result instead of throwing out of the Lambda
 * handler after the paid analysis work is already done (audit finding 6). Each attempt re-reads the
 * Booth state: cue writes are keyed by cue id, flags by flag id and the timeline write is conditional
 * on the version read in that attempt, so a failed attempt leaves at most a partial set of new cues
 * that the next attempt skips rather than duplicating.
 */
export async function publishArtifactsResult(
  publisher: BoothPublisher,
  projectId: string,
  artifacts: Artifacts,
  newId: () => string,
  attempt?: string,
  now: () => string = () => new Date().toISOString(),
): Promise<Result<PublishResult>> {
  for (let tryNumber = 1; tryNumber <= PUBLISH_ATTEMPTS; tryNumber++) {
    try {
      return ok(await publishArtifacts(publisher, projectId, artifacts, newId, attempt, now));
    } catch (error) {
      console.error(
        `publish attempt ${tryNumber} failed: ${error instanceof Error ? error.name : "unknown"}`,
      );
    }
  }
  return err("E_INTERNAL", "The analysis output could not be published.");
}

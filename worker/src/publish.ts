import type {
  Cue,
  IdentifiedSpeechSpan,
  ReadAloud,
  Shot,
  SpeechCorrection,
} from "../../core/src/index";
import type { Artifacts } from "./artifacts";

/**
 * Writes the analysis output that the studio reads into the Booth table (T-025): cues, the
 * timeline (shots, read-aloud blocks and the speech map). The shapes match
 * apps/booth/lib/repository/types.ts. The Booth type cannot be imported here, so the shape is
 * repeated and kept in step by hand.
 *
 * Limits, on purpose:
 * - A cue is written only when it is measured and its id is new. A cue that a person has changed
 *   is never overwritten.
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

/** A cue as the Booth stores it: the core cue with a version. */
export type BoothCue = Cue & { version: number };

/**
 * Idempotency key of a root draft cue: one draft per shot. A retry that drafts a shot again gets a
 * new cue id, so the id check alone would write a second cue for the same shot (V-3). Shortened
 * drafts (with `replacesCueId`) have no key and are never gated by it.
 */
export function draftKey(cue: Pick<Cue, "shotId" | "source" | "replacesCueId">): string | null {
  if (cue.source !== "shot" || cue.replacesCueId !== undefined) return null;
  return `shot:${cue.shotId}`;
}

/** The writes this step makes. The DynamoDB adapter implements it (worker/src/repository.ts). */
export interface BoothPublisher {
  listCueIds(projectId: string): Promise<Set<string>>;
  /** Idempotency keys (see `draftKey`) of the root draft cues already stored. */
  listDraftKeys(projectId: string): Promise<Set<string>>;
  putCue(projectId: string, cue: BoothCue): Promise<void>;
  getTimeline(projectId: string): Promise<BoothTimeline | null>;
  putTimeline(projectId: string, timeline: BoothTimeline): Promise<void>;
}

export interface PublishResult {
  cuesWritten: number;
  timelineWritten: boolean;
}

/** Copies the fields the Booth cue has. Worker-only fields (critic findings) are not stored. */
function boothCueFrom(cue: Cue): BoothCue {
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
    version: 1,
  };
}

/**
 * Publishes the artifacts of one run. `newId` makes ids for speech spans that are written fresh.
 * Returns how many cues and whether the timeline were written.
 */
export async function publishArtifacts(
  publisher: BoothPublisher,
  projectId: string,
  artifacts: Artifacts,
  newId: () => string,
): Promise<PublishResult> {
  const existing = await publisher.listCueIds(projectId);
  const draftKeys = await publisher.listDraftKeys(projectId);
  let cuesWritten = 0;
  for (const cue of artifacts.cues) {
    if (cue.duration === undefined || existing.has(cue.id)) continue;
    const key = draftKey(cue);
    if (key !== null && draftKeys.has(key)) continue;
    await publisher.putCue(projectId, boothCueFrom({ ...cue, duration: cue.duration }));
    if (key !== null) draftKeys.add(key);
    cuesWritten += 1;
  }

  const hasTimelineOutput =
    artifacts.shots.length > 0 || artifacts.speech.length > 0 || artifacts.cards.length > 0;
  if (!hasTimelineOutput) return { cuesWritten, timelineWritten: false };

  const prior = await publisher.getTimeline(projectId);
  const keepPersonEdits = prior !== null && prior.corrections.length > 0;
  const speech: IdentifiedSpeechSpan[] =
    keepPersonEdits && prior !== null
      ? prior.speech
      : artifacts.speech.map((span) => ({ id: newId(), start: span.start, end: span.end }));
  const timeline: BoothTimeline = {
    version: (prior?.version ?? 0) + 1,
    speech,
    readAloud: artifacts.cards.map((card) => card.readAloud),
    shots: artifacts.shots,
    corrections: prior?.corrections ?? [],
  };
  await publisher.putTimeline(projectId, timeline);
  return { cuesWritten, timelineWritten: true };
}

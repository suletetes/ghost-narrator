import {
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  type AttributeValue,
  type DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import type { Project } from "../../core/src/index";
import { emptyArtifacts, type Artifacts } from "./artifacts";
import type { AnalysisRepository, ProjectPatch } from "./handler";
import {
  draftKey,
  type BoothCue,
  type BoothFlag,
  type BoothPublisher,
  type BoothTimeline,
} from "./publish";
import type { ObjectStore } from "./store";
import type { StageRecord } from "./stages";

/**
 * The Worker's view of the Booth table. It uses the same keys as the Booth DynamoDB adapter
 * (apps/booth/lib/repository/dynamo.ts), so both sides read the same items:
 *
 *   PROJECTS            / <projectId>          project
 *   PROJECT#<projectId> / RUN                  run record; the Worker reads and clears cancelRequested
 *   PROJECT#<projectId> / STAGE#<stage>        stage record written by the Worker
 *   PROJECT#<projectId> / CUE#<cueId>          cue, written by the Worker only when the id is new
 *   PROJECT#<projectId> / TIMELINE             timeline: shots, read-aloud blocks, speech map
 *
 * Artifacts are not stored in the table. They are JSON objects in the bucket under
 * `artifacts/<projectId>.json`, because a long clip can produce an item over the DynamoDB size limit.
 */
type Item = Record<string, AttributeValue>;

const PROJECTS = "PROJECTS";

/** Attempts at a conditional write when another writer changes the item in between. */
const WRITE_ATTEMPTS = 12;

/** Smallest and largest wait after a conditional write conflict, in milliseconds. */
const RETRY_BASE_MS = 2;
const RETRY_CAP_MS = 20;

/**
 * A bounded, jittered wait that spreads competing writers out after a conflict. The jitter keeps two
 * writers that lost the same race from colliding again on the next attempt.
 */
function retryDelay(attempt: number, random: () => number = Math.random): Promise<void> {
  const ceiling = Math.min(RETRY_BASE_MS * 2 ** (attempt - 1), RETRY_CAP_MS);
  const ms = Math.round(ceiling * (0.5 + random() / 2));
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function partition(projectId: string): string {
  return `PROJECT#${projectId}`;
}

function artifactKey(projectId: string): string {
  return `artifacts/${projectId}.json`;
}

function isConditionFailed(error: unknown): boolean {
  return error instanceof Error && error.name === "ConditionalCheckFailedException";
}

/**
 * Parses a stored item body. A corrupt body is skipped with a named log instead of throwing out of
 * the read path and aborting the run with an opaque Lambda failure (BUG-022).
 */
function readBody<T>(item: Item | undefined, key: string): T | null {
  const body = item?.body?.S;
  if (body === undefined) return null;
  try {
    return JSON.parse(body) as T;
  } catch {
    console.warn(`Ignoring corrupt stored item ${key}: invalid JSON.`);
    return null;
  }
}

/** Reads every page of the items under one partition whose sort key starts with `prefix`. */
async function queryPrefix(
  client: DynamoDBClient,
  table: string,
  pk: string,
  prefix: string,
): Promise<Item[]> {
  const items: Item[] = [];
  let startKey: Record<string, AttributeValue> | undefined;
  do {
    const out = await client.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: "pk = :pk AND begins_with(sk, :sk)",
        ExpressionAttributeValues: { ":pk": { S: pk }, ":sk": { S: prefix } },
        ExclusiveStartKey: startKey,
      }),
    );
    items.push(...((out.Items ?? []) as Item[]));
    startKey = out.LastEvaluatedKey;
  } while (startKey !== undefined);
  return items;
}

function keyOf(pk: string, sk: string): Record<string, AttributeValue> {
  return { pk: { S: pk }, sk: { S: sk } };
}

/** Human-readable key for a read-path log when a stored body cannot be parsed (BUG-022). */
function itemLabel(item: Item | undefined): string {
  return `${item?.pk?.S ?? "?"}|${item?.sk?.S ?? "?"}`;
}

function itemOf(pk: string, sk: string, record: unknown): Item {
  return { ...keyOf(pk, sk), body: { S: JSON.stringify(record) } };
}

/**
 * A Booth item that a versioned write checks. The Booth's conditions read the top-level `version`
 * attribute, so the Worker writes it too, equal to the version in the body.
 */
/**
 * The RUN item as the Booth writes it: the body, plus `active` as a top-level boolean that the Booth
 * claim condition reads (apps/booth/lib/repository/dynamo.ts runItem). A RUN written without it would
 * count as inactive, so a second run could start.
 */
function runItemOf(pk: string, body: Record<string, unknown>): Item {
  return { ...itemOf(pk, "RUN", body), active: { BOOL: body.active === true } };
}

function versionedItemOf(pk: string, sk: string, record: { version: number }): Item {
  return { ...itemOf(pk, sk, record), version: { N: String(record.version) } };
}

/** DynamoDB adapter for the analysis pipeline. */
export class DynamoAnalysisRepository implements AnalysisRepository {
  constructor(
    private readonly client: DynamoDBClient,
    private readonly table: string,
    private readonly store: ObjectStore,
  ) {}

  async getProject(projectId: string): Promise<Project | null> {
    const out = await this.client.send(
      new GetItemCommand({ TableName: this.table, Key: keyOf(PROJECTS, projectId) }),
    );
    return readBody<Project>(out.Item as Item | undefined, `PROJECTS|${projectId}`);
  }

  /**
   * Writes the Worker's fields onto the stored project. The Booth writes the whole project item and
   * keeps no version, so a write made from an old copy would drop the Booth's edits. This write is
   * conditional on the body it read. On a conflict the item is read again and merged.
   */
  async patchProject(projectId: string, patch: ProjectPatch): Promise<Project> {
    for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt++) {
      const out = await this.client.send(
        new GetItemCommand({ TableName: this.table, Key: keyOf(PROJECTS, projectId) }),
      );
      const raw = (out.Item as Item | undefined)?.body?.S;
      if (raw === undefined) throw new Error("The project is not stored.");
      let stored: Project;
      try {
        stored = JSON.parse(raw) as Project;
      } catch {
        throw new Error(`The stored project ${PROJECTS}|${projectId} has invalid JSON.`);
      }
      const merged: Project = { ...stored, ...patch };
      try {
        await this.client.send(
          new PutItemCommand({
            TableName: this.table,
            Item: itemOf(PROJECTS, projectId, merged),
            ConditionExpression: "#body = :seen",
            ExpressionAttributeNames: { "#body": "body" },
            ExpressionAttributeValues: { ":seen": { S: raw } },
          }),
        );
        return merged;
      } catch (error) {
        if (!isConditionFailed(error)) throw error;
        if (attempt < WRITE_ATTEMPTS) await retryDelay(attempt);
      }
    }
    throw new Error("The project changed too often to update.");
  }

  async getArtifacts(projectId: string): Promise<Artifacts> {
    const bytes = await this.store.getBytes(artifactKey(projectId));
    if (bytes === null) return emptyArtifacts();
    try {
      return JSON.parse(new TextDecoder().decode(bytes)) as Artifacts;
    } catch {
      console.warn(`Ignoring corrupt stored item ${artifactKey(projectId)}: invalid JSON.`);
      return emptyArtifacts();
    }
  }

  async putArtifacts(projectId: string, artifacts: Artifacts): Promise<void> {
    await this.store.putBytes(
      artifactKey(projectId),
      new TextEncoder().encode(JSON.stringify(artifacts)),
      "application/json",
    );
  }

  async getStages(projectId: string): Promise<StageRecord[]> {
    const items = await queryPrefix(this.client, this.table, partition(projectId), "STAGE#");
    return items
      .map((item) => readBody<StageRecord>(item, itemLabel(item)))
      .filter((record): record is StageRecord => record !== null);
  }

  /**
   * Last-write-wins on the stage item. This is safe because the Booth allows one run per project at
   * a time (single-run assumption): two writers to the same stage cannot both be active. Adding a
   * version condition here would have to account for retries resetting a done stage to waiting, so
   * the invariant is documented rather than enforced (BUG-033).
   */
  async putStage(record: StageRecord): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: itemOf(partition(record.projectId), `STAGE#${record.stage}`, record),
      }),
    );
  }

  async isCancelRequested(projectId: string): Promise<boolean> {
    const run = await this.readRun(projectId);
    return run?.body.cancelRequested === true;
  }

  /**
   * Clears the cancel flag the Booth set. The write is conditional on the run record being the one
   * read here. If the Booth wrote the run in between, that newer record stands, including any cancel
   * it set.
   */
  async clearCancelRequested(projectId: string): Promise<void> {
    const seen = await this.readRun(projectId);
    if (seen === null || seen.body.cancelRequested !== true) return;
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: runItemOf(partition(projectId), { ...seen.body, cancelRequested: false }),
          ConditionExpression: "#body = :seen",
          ExpressionAttributeNames: { "#body": "body" },
          ExpressionAttributeValues: { ":seen": { S: seen.raw } },
        }),
      );
    } catch (error) {
      if (isConditionFailed(error)) return;
      throw error;
    }
  }

  /**
   * Ends the run this invocation belongs to, so the Booth can start, retry or delete straight away.
   * The write is conditional on the run record read here, and is skipped when the stored run has
   * another `attempt` (a newer run the Booth started). A run with no `attempt` is ended too.
   */
  async endRun(projectId: string, attempt: string | undefined, nowIso: string): Promise<void> {
    for (let i = 1; i <= WRITE_ATTEMPTS; i++) {
      const seen = await this.readRun(projectId);
      if (seen === null || seen.body.active !== true) return;
      const storedAttempt = seen.body.attempt;
      if (attempt !== undefined && typeof storedAttempt === "string" && storedAttempt !== attempt) {
        return;
      }
      try {
        await this.client.send(
          new PutItemCommand({
            TableName: this.table,
            Item: runItemOf(partition(projectId), {
              ...seen.body,
              active: false,
              cancelRequested: false,
              updatedAt: nowIso,
            }),
            ConditionExpression: "#body = :seen",
            ExpressionAttributeNames: { "#body": "body" },
            ExpressionAttributeValues: { ":seen": { S: seen.raw } },
          }),
        );
        return;
      } catch (error) {
        if (!isConditionFailed(error)) throw error;
        if (i < WRITE_ATTEMPTS) await retryDelay(i);
      }
    }
  }

  /** The stored run as it was read: the raw body for the condition, and the parsed record. */
  private async readRun(
    projectId: string,
  ): Promise<{ raw: string; body: Record<string, unknown> } | null> {
    const out = await this.client.send(
      new GetItemCommand({ TableName: this.table, Key: keyOf(partition(projectId), "RUN") }),
    );
    const raw = (out.Item as Item | undefined)?.body?.S;
    if (raw === undefined) return null;
    try {
      return { raw, body: JSON.parse(raw) as Record<string, unknown> };
    } catch {
      console.warn(`Ignoring corrupt stored item ${partition(projectId)}|RUN: invalid JSON.`);
      return null;
    }
  }
}

/** Writes cues and the timeline to the Booth keys (see the table comment above). */
export class DynamoBoothPublisher implements BoothPublisher {
  constructor(
    private readonly client: DynamoDBClient,
    private readonly table: string,
  ) {}

  async listCueIds(projectId: string): Promise<Set<string>> {
    const items = await queryPrefix(this.client, this.table, partition(projectId), "CUE#");
    const ids = items
      .map((item) => readBody<{ id?: unknown }>(item, itemLabel(item))?.id)
      .filter((id): id is string => typeof id === "string");
    return new Set(ids);
  }

  async listDrafts(projectId: string): Promise<Map<string, BoothCue>> {
    const drafts = new Map<string, BoothCue>();
    for (const cue of await this.listCues(projectId)) {
      const key = draftKey(cue);
      if (key !== null && !drafts.has(key)) drafts.set(key, cue);
    }
    return drafts;
  }

  async listCues(projectId: string): Promise<BoothCue[]> {
    const items = await queryPrefix(this.client, this.table, partition(projectId), "CUE#");
    return items
      .map((item) => readBody<BoothCue>(item, itemLabel(item)))
      .filter((cue): cue is BoothCue => cue !== null);
  }

  async putCue(projectId: string, cue: BoothCue): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: versionedItemOf(partition(projectId), `CUE#${cue.id}`, cue),
      }),
    );
  }

  /**
   * Atomically claims the next shortened-draft slot for a cue with a conditional write. Two
   * concurrent requests race for the same slot item; only one wins, so the per-cue cap cannot be
   * exceeded (BUG-020). Returns the claimed slot, or null when all `max` slots are taken.
   */
  async reserveShorten(projectId: string, cueId: string, max: number): Promise<number | null> {
    // Start above the drafts already stored, so the cap covers drafts made by the analysis pipeline
    // as well as by this endpoint, not just the slots claimed through this method.
    const cues = await this.listCues(projectId);
    const existing = cues.filter((cue) => cue.replacesCueId === cueId).length;
    for (let slot = existing; slot < max; slot++) {
      try {
        await this.client.send(
          new PutItemCommand({
            TableName: this.table,
            Item: keyOf(partition(projectId), `SHORTEN#${cueId}#${slot}`),
            ConditionExpression: "attribute_not_exists(sk)",
          }),
        );
        return slot;
      } catch (error) {
        if (!isConditionFailed(error)) throw error;
      }
    }
    return null;
  }

  /** Returns a slot claimed by `reserveShorten` when the draft could not be made (BUG-020). */
  async releaseShorten(projectId: string, cueId: string, slot: number): Promise<void> {
    await this.client.send(
      new DeleteItemCommand({
        TableName: this.table,
        Key: keyOf(partition(projectId), `SHORTEN#${cueId}#${slot}`),
      }),
    );
  }

  async putFlag(projectId: string, flag: BoothFlag): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: itemOf(partition(projectId), `FLAG#${flag.id}`, flag),
      }),
    );
  }

  /**
   * Replaces a stored draft only while its top-level `version` is still `storedVersion`. A person's
   * edit bumps that version, so a write made after such an edit fails and the edit stays.
   */
  async replaceDraft(projectId: string, cue: BoothCue, storedVersion: number): Promise<boolean> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: versionedItemOf(partition(projectId), `CUE#${cue.id}`, cue),
          ConditionExpression: "#version = :stored",
          ExpressionAttributeNames: { "#version": "version" },
          ExpressionAttributeValues: { ":stored": { N: String(storedVersion) } },
        }),
      );
      return true;
    } catch (error) {
      if (isConditionFailed(error)) return false;
      throw error;
    }
  }

  async getTimeline(projectId: string): Promise<BoothTimeline | null> {
    const out = await this.client.send(
      new GetItemCommand({ TableName: this.table, Key: keyOf(partition(projectId), "TIMELINE") }),
    );
    return readBody<BoothTimeline>(
      out.Item as Item | undefined,
      `${partition(projectId)}|TIMELINE`,
    );
  }

  async putTimeline(
    projectId: string,
    timeline: BoothTimeline,
    priorVersion: number | null,
  ): Promise<boolean> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: versionedItemOf(partition(projectId), "TIMELINE", timeline),
          ...(priorVersion === null
            ? { ConditionExpression: "attribute_not_exists(sk)" }
            : {
                ConditionExpression: "#version = :prior",
                ExpressionAttributeNames: { "#version": "version" },
                ExpressionAttributeValues: { ":prior": { N: String(priorVersion) } },
              }),
        }),
      );
      return true;
    } catch (error) {
      if (isConditionFailed(error)) return false;
      throw error;
    }
  }
}

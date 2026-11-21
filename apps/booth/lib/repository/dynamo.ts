import {
  ConditionalCheckFailedException,
  DeleteItemCommand,
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  TransactWriteItemsCommand,
  TransactionCanceledException,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import type { AttributeValue, TransactWriteItem } from "@aws-sdk/client-dynamodb";
import type { Decision, Project } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import {
  DuplicateDecisionError,
  IdempotencyConflictError,
  VersionConflictError,
  compareDecisions,
  generationCounterKeys,
} from "./types";
import type {
  BoothRepository,
  CueWrite,
  GenerationScopes,
  IdempotencyRecord,
  RunRecord,
  SessionRecord,
  FlagRecord,
  StoredCue,
  Timeline,
  TransitionCommit,
} from "./types";

/**
 * One DynamoDB table (`DDB_TABLE`) with a string partition key `pk` and sort key `sk`. Each item
 * keeps its record as JSON in `body`.
 *
 *   PROJECTS           / <projectId>          project
 *   PROJECT#<projectId> / CUE#<cueId>         cue
 *   PROJECT#<projectId> / DEC#<decisionId>    decision (written once, never replaced)
 *   PROJECT#<projectId> / RUN                 analysis run state
 *   PROJECT#<projectId> / STAGE#<stage>       stage record written by the Worker
 *   SESSION#<idHash>   / META                 session
 */
type Item = Record<string, AttributeValue>;

interface Key {
  pk: string;
  sk: string;
}

const PROJECTS = "PROJECTS";

function projectPartition(projectId: string): string {
  return `PROJECT#${projectId}`;
}

function toKey(key: Key): Item {
  return { pk: { S: key.pk }, sk: { S: key.sk } };
}

function readBody<T>(item: Item | undefined): T | null {
  const body = item?.body?.S;
  return body === undefined ? null : (JSON.parse(body) as T);
}

function writeItem(key: Key, record: unknown): Item {
  return { ...toKey(key), body: { S: JSON.stringify(record) } };
}

/**
 * Name of the table TTL attribute (infra/src/stacks/data-stack.ts). DynamoDB deletes an item some
 * time after this epoch second passes, so it only cleans up. Every read still checks its own expiry.
 */
export const TTL_ATTRIBUTE = "ttl";

/** How long a COUNTER item lives. The longest window is a UTC day (the daily cap), so two days. */
export const COUNTER_TTL_SECONDS = 2 * 24 * 60 * 60;

/** Extra time a session or idempotency item stays after its own expiry, so a late read still sees it expired. */
const EXPIRY_GRACE_SECONDS = 60 * 60;

/**
 * How many times deleteProject sweeps the child partition (F16). A Worker still finishing a cancelled
 * run can write a stage after the first query. The last sweep is the fallback for a late write; after
 * it the project is gone and the stale child is harmless, and TTL or a later cleanup removes it.
 */
const DELETE_SWEEPS = 3;

/** DynamoDB allows at most 25 actions in one TransactWriteItems call. */
const DELETE_TRANSACTION_LIMIT = 25;

function ttlAt(expiresAtIso: string): Item {
  const at = Date.parse(expiresAtIso);
  if (!Number.isFinite(at)) return {};
  return { [TTL_ATTRIBUTE]: { N: String(Math.ceil(at / 1000) + EXPIRY_GRACE_SECONDS) } };
}

/** Reads every page of a query. */
async function queryAll(
  client: DynamoDBClient,
  table: string,
  pk: string,
  skPrefix?: string,
): Promise<Item[]> {
  const items: Item[] = [];
  let startKey: Record<string, AttributeValue> | undefined;
  do {
    const out = await client.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression:
          skPrefix === undefined ? "pk = :pk" : "pk = :pk AND begins_with(sk, :sk)",
        ExpressionAttributeValues:
          skPrefix === undefined
            ? { ":pk": { S: pk } }
            : { ":pk": { S: pk }, ":sk": { S: skPrefix } },
        ExclusiveStartKey: startKey,
      }),
    );
    items.push(...((out.Items ?? []) as Item[]));
    startKey = out.LastEvaluatedKey;
  } while (startKey !== undefined);
  return items;
}

export class DynamoRepository implements BoothRepository {
  constructor(
    private readonly client: DynamoDBClient,
    private readonly table: string,
    private readonly nowMs: () => number = Date.now,
  ) {}

  async putProject(project: Project): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: writeItem({ pk: PROJECTS, sk: project.id }, project),
      }),
    );
  }

  /** Writes the project only when the stored body is the copy the caller read (V-4). */
  async writeProject(project: Project, seen: Project): Promise<void> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: writeItem({ pk: PROJECTS, sk: project.id }, project),
          ConditionExpression: "#body = :seen",
          ExpressionAttributeNames: { "#body": "body" },
          ExpressionAttributeValues: { ":seen": { S: JSON.stringify(seen) } },
        }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) throw new VersionConflictError();
      throw error;
    }
  }

  async getProject(id: string): Promise<Project | null> {
    const out = await this.client.send(
      new GetItemCommand({ TableName: this.table, Key: toKey({ pk: PROJECTS, sk: id }) }),
    );
    return readBody<Project>(out.Item as Item | undefined);
  }

  async listProjects(): Promise<Project[]> {
    const items = await queryAll(this.client, this.table, PROJECTS);
    return items.map((i) => readBody<Project>(i)).filter((p): p is Project => p !== null);
  }

  /**
   * Delete the project and every child found in its partition (F16). Child deletes and the conditional
   * delete of the PROJECTS item are grouped into TransactWriteItems batches of at most 25 actions, so
   * each batch is atomic: a stale project delete cancels the whole final batch and none of its child
   * deletes are applied. The project is deleted only while it still equals the copy just read, so a
   * field a Worker saved mid-delete is not silently dropped. The child query is paginated by queryAll,
   * and the partition is re-queried after each sweep so a stage written late is still removed. A missing
   * project is not an error.
   */
  async deleteProject(id: string): Promise<void> {
    const partition = projectPartition(id);
    const projectKey = toKey({ pk: PROJECTS, sk: id });
    for (let sweep = 0; sweep < DELETE_SWEEPS; sweep++) {
      const project = await this.client.send(
        new GetItemCommand({ TableName: this.table, Key: projectKey }),
      );
      const body = (project.Item as Item | undefined)?.body?.S;
      const children = await queryAll(this.client, this.table, partition);

      const deletes: TransactWriteItem[] = children.map((child) => ({
        Delete: {
          TableName: this.table,
          Key: { pk: child.pk ?? { S: partition }, sk: child.sk ?? { S: "" } },
        },
      }));
      // The project delete is last, so it always lands in the final batch.
      if (body !== undefined) {
        deletes.push({
          Delete: {
            TableName: this.table,
            Key: projectKey,
            ConditionExpression: "#body = :seen",
            ExpressionAttributeNames: { "#body": "body" },
            ExpressionAttributeValues: { ":seen": { S: body } },
          },
        });
      }

      try {
        for (let offset = 0; offset < deletes.length; offset += DELETE_TRANSACTION_LIMIT) {
          await this.client.send(
            new TransactWriteItemsCommand({
              TransactItems: deletes.slice(offset, offset + DELETE_TRANSACTION_LIMIT),
            }),
          );
        }
      } catch (error) {
        const projectChanged =
          error instanceof TransactionCanceledException &&
          error.CancellationReasons?.some((r) => r.Code === "ConditionalCheckFailed");
        if (!projectChanged) throw error;
        // The project changed during this sweep. The transaction was cancelled, so no child in the
        // final batch was deleted either. The next sweep reads the new copy and deletes everything.
      }
      if ((await queryAll(this.client, this.table, partition)).length === 0) return;
    }
  }

  /** A cue item. `version` is also a top-level number, so a condition can compare it (REQ-STU-027). */
  private cueItem(projectId: string, cue: StoredCue): Item {
    return {
      ...writeItem({ pk: projectPartition(projectId), sk: `CUE#${cue.id}` }, cue),
      version: { N: String(cue.version) },
    };
  }

  async putCue(projectId: string, cue: StoredCue): Promise<void> {
    await this.client.send(
      new PutItemCommand({ TableName: this.table, Item: this.cueItem(projectId, cue) }),
    );
  }

  async writeCues(projectId: string, writes: CueWrite[]): Promise<void> {
    if (writes.length === 0) return;
    try {
      await this.client.send(
        new TransactWriteItemsCommand({
          TransactItems: writes.map((w) => ({
            Put: {
              TableName: this.table,
              Item: this.cueItem(projectId, w.cue),
              ConditionExpression: "attribute_exists(sk) AND #v = :expected",
              ExpressionAttributeNames: { "#v": "version" },
              ExpressionAttributeValues: { ":expected": { N: String(w.expectedVersion) } },
            },
          })),
        }),
      );
    } catch (error) {
      if (
        error instanceof TransactionCanceledException &&
        error.CancellationReasons?.some((r) => r.Code === "ConditionalCheckFailed")
      ) {
        throw new VersionConflictError();
      }
      throw error;
    }
  }

  async commitTransition(projectId: string, commit: TransitionCommit): Promise<void> {
    const partition = projectPartition(projectId);
    const cueItems = commit.cues.map((w) => ({
      Put: {
        TableName: this.table,
        Item: this.cueItem(projectId, w.cue),
        ConditionExpression: "attribute_exists(sk) AND #v = :expected",
        ExpressionAttributeNames: { "#v": "version" },
        ExpressionAttributeValues: { ":expected": { N: String(w.expectedVersion) } },
      },
    }));
    const decisionItems = commit.decisions.map((d) => ({
      Put: {
        TableName: this.table,
        Item: writeItem({ pk: partition, sk: `DEC#${d.id}` }, d),
        ConditionExpression: "attribute_not_exists(sk)",
      },
    }));
    const flagItems = commit.flags.map((f) => ({
      Put: { TableName: this.table, Item: writeItem({ pk: partition, sk: `FLAG#${f.id}` }, f) },
    }));
    const idempotencyItem = {
      Put: {
        TableName: this.table,
        Item: this.idempotencyItem(commit.idempotency.scope, commit.idempotency.record),
        // Only the holder of the pending claim may finalize it. A completed record is never
        // overwritten, so a failed write cannot leave a replayable success (BUG-005).
        ...this.idempotencyFinalizeCondition(),
      },
    };
    try {
      await this.client.send(
        new TransactWriteItemsCommand({
          TransactItems: [...cueItems, ...decisionItems, ...flagItems, idempotencyItem],
        }),
      );
    } catch (error) {
      if (error instanceof TransactionCanceledException) {
        const reasons = error.CancellationReasons ?? [];
        const failed = reasons.findIndex((r) => r.Code === "ConditionalCheckFailed");
        if (failed >= 0 && failed < cueItems.length) throw new VersionConflictError();
        const decisionIndex = failed - cueItems.length;
        const decision = commit.decisions[decisionIndex];
        if (decision !== undefined) throw new DuplicateDecisionError(decision.id);
        if (failed >= cueItems.length + commit.decisions.length + commit.flags.length) {
          throw new IdempotencyConflictError(commit.idempotency.scope);
        }
      }
      throw error;
    }
  }

  async listCues(projectId: string): Promise<StoredCue[]> {
    const items = await queryAll(this.client, this.table, projectPartition(projectId), "CUE#");
    return items.map((i) => readBody<StoredCue>(i)).filter((c): c is StoredCue => c !== null);
  }

  async appendDecision(projectId: string, decision: Decision): Promise<void> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: writeItem({ pk: projectPartition(projectId), sk: `DEC#${decision.id}` }, decision),
          ConditionExpression: "attribute_not_exists(sk)",
        }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        throw new DuplicateDecisionError(decision.id);
      }
      throw error;
    }
  }

  async listDecisions(projectId: string): Promise<Decision[]> {
    const items = await queryAll(this.client, this.table, projectPartition(projectId), "DEC#");
    return items
      .map((i) => readBody<Decision>(i))
      .filter((d): d is Decision => d !== null)
      .sort(compareDecisions);
  }

  async getSession(idHash: string): Promise<SessionRecord | null> {
    const out = await this.client.send(
      new GetItemCommand({
        TableName: this.table,
        Key: toKey({ pk: `SESSION#${idHash}`, sk: "META" }),
      }),
    );
    return readBody<SessionRecord>(out.Item as Item | undefined);
  }

  async putSession(record: SessionRecord): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: {
          ...writeItem({ pk: `SESSION#${record.idHash}`, sk: "META" }, record),
          ...ttlAt(record.expiresAt),
        },
      }),
    );
  }

  /**
   * One transaction creates the new token record and expires the old one (F11). The new key must be
   * free and the old record must still be the copy the caller read; otherwise the transaction is
   * cancelled and nothing changes. This closes the window where a crash between two PutItem calls
   * leaves a describer token live while the new one is already in the wild.
   */
  async rotateSessionToken(
    oldKey: string,
    oldRecord: SessionRecord,
    newRecord: SessionRecord,
    expiredRecord: SessionRecord,
  ): Promise<boolean> {
    try {
      await this.client.send(
        new TransactWriteItemsCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.table,
                Item: {
                  ...writeItem({ pk: `SESSION#${newRecord.idHash}`, sk: "META" }, newRecord),
                  ...ttlAt(newRecord.expiresAt),
                },
                ConditionExpression: "attribute_not_exists(sk)",
              },
            },
            {
              Put: {
                TableName: this.table,
                Item: {
                  ...writeItem({ pk: `SESSION#${oldKey}`, sk: "META" }, expiredRecord),
                  ...ttlAt(expiredRecord.expiresAt),
                },
                ConditionExpression: "#body = :expected",
                ExpressionAttributeNames: { "#body": "body" },
                ExpressionAttributeValues: { ":expected": { S: JSON.stringify(oldRecord) } },
              },
            },
          ],
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof TransactionCanceledException) return false;
      throw error;
    }
  }

  async getRun(projectId: string): Promise<RunRecord | null> {
    const out = await this.client.send(
      new GetItemCommand({
        TableName: this.table,
        Key: toKey({ pk: projectPartition(projectId), sk: "RUN" }),
      }),
    );
    return readBody<RunRecord>(out.Item as Item | undefined);
  }

  /** A run item. `active` is also a top-level boolean, so a condition can test it (REQ-STU-023). */
  private runItem(projectId: string, run: RunRecord): Item {
    return {
      ...writeItem({ pk: projectPartition(projectId), sk: "RUN" }, run),
      active: { BOOL: run.active },
    };
  }

  async putRun(projectId: string, run: RunRecord): Promise<void> {
    await this.client.send(
      new PutItemCommand({ TableName: this.table, Item: this.runItem(projectId, run) }),
    );
  }

  /** Conditional run write for settlement and cancel (F15). A concurrent Worker write wins. */
  async putRunIfUnchanged(
    projectId: string,
    run: RunRecord,
    expected: RunRecord,
  ): Promise<boolean> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: this.runItem(projectId, run),
          ConditionExpression: "#body = :expected",
          ExpressionAttributeNames: { "#body": "body" },
          ExpressionAttributeValues: { ":expected": { S: JSON.stringify(expected) } },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async claimRun(projectId: string, run: RunRecord): Promise<boolean> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: this.runItem(projectId, run),
          // A RUN item written without the top-level attribute (before it was added, or by the
          // Worker from the body alone) counts as inactive.
          ConditionExpression:
            "attribute_not_exists(sk) OR attribute_not_exists(#a) OR #a = :inactive",
          ExpressionAttributeNames: { "#a": "active" },
          ExpressionAttributeValues: { ":inactive": { BOOL: false } },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async getStages(projectId: string): Promise<StageRecord[]> {
    const items = await queryAll(this.client, this.table, projectPartition(projectId), "STAGE#");
    return items.map((i) => readBody<StageRecord>(i)).filter((s): s is StageRecord => s !== null);
  }

  async putStage(record: StageRecord): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: writeItem(
          { pk: projectPartition(record.projectId), sk: `STAGE#${record.stage}` },
          record,
        ),
      }),
    );
  }

  /** Conditional stage write for liveness settlement (F15). A stage the Worker just wrote wins. */
  async putStageIfUnchanged(record: StageRecord, expected: StageRecord): Promise<boolean> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: writeItem(
            { pk: projectPartition(record.projectId), sk: `STAGE#${record.stage}` },
            record,
          ),
          ConditionExpression: "#body = :expected",
          ExpressionAttributeNames: { "#body": "body" },
          ExpressionAttributeValues: { ":expected": { S: JSON.stringify(expected) } },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  /**
   * Claims the global day counter and any configured secondary counters in one transaction (BUG-012).
   * All-or-nothing: a full per-session or per-address bucket never leaves a consumed global slot.
   */
  async claimGenerationSlot(
    utcDay: string,
    cap: number,
    scopes: GenerationScopes = {},
  ): Promise<boolean> {
    const counters: Array<{ key: string; limit: number }> = [{ key: `CAP#${utcDay}`, limit: cap }];
    if (scopes.sessionId !== undefined && scopes.sessionCap !== undefined) {
      counters.push({
        key: `CAP#${utcDay}#session#${scopes.sessionId}`,
        limit: scopes.sessionCap,
      });
    }
    if (scopes.address !== undefined && scopes.addressCap !== undefined) {
      counters.push({ key: `CAP#${utcDay}#addr#${scopes.address}`, limit: scopes.addressCap });
    }
    // A limit of 0 means "refuse". DynamoDB evaluates `attribute_not_exists(#n) OR #n < :cap`
    // as true for a missing counter even when :cap is 0, which would open the gate on the first
    // call. Fail closed before sending the transaction, exactly as claimCounter does (audit
    // finding 1). MemoryRepository and the test fake already fail closed here.
    if (counters.some(({ limit }) => limit <= 0)) return false;
    if (counters.length === 1) return this.claimCounter(`CAP#${utcDay}`, cap);

    const ttl = Math.ceil(this.nowMs() / 1000) + COUNTER_TTL_SECONDS;
    try {
      await this.client.send(
        new TransactWriteItemsCommand({
          TransactItems: counters.map(({ key, limit }): TransactWriteItem => ({
            Update: {
              TableName: this.table,
              Key: toKey({ pk: "COUNTER", sk: key }),
              UpdateExpression: "ADD #n :one SET #ttl = if_not_exists(#ttl, :ttl)",
              ConditionExpression: "attribute_not_exists(#n) OR #n < :cap",
              ExpressionAttributeNames: { "#n": "count", "#ttl": TTL_ATTRIBUTE },
              ExpressionAttributeValues: {
                ":one": { N: "1" },
                ":cap": { N: String(limit) },
                ":ttl": { N: String(ttl) },
              },
            },
          })),
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof TransactionCanceledException) return false;
      throw error;
    }
  }

  /** Return slots taken by a claim that could not be launched (audit finding 4). Never below zero. */
  async refundGenerationSlot(utcDay: string, scopes: GenerationScopes = {}): Promise<void> {
    for (const key of generationCounterKeys(utcDay, scopes)) {
      try {
        await this.client.send(
          new UpdateItemCommand({
            TableName: this.table,
            Key: toKey({ pk: "COUNTER", sk: key }),
            UpdateExpression: "ADD #n :minusOne",
            ConditionExpression: "attribute_exists(#n) AND #n > :zero",
            ExpressionAttributeNames: { "#n": "count" },
            ExpressionAttributeValues: {
              ":minusOne": { N: "-1" },
              ":zero": { N: "0" },
            },
          }),
        );
      } catch (error) {
        // A bucket that was never claimed (or is already at zero) needs no refund.
        if (error instanceof ConditionalCheckFailedException) continue;
        throw error;
      }
    }
  }

  async claimCounter(key: string, limit: number): Promise<boolean> {
    if (limit <= 0) return false;
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.table,
          Key: toKey({ pk: "COUNTER", sk: key }),
          UpdateExpression: "ADD #n :one SET #ttl = if_not_exists(#ttl, :ttl)",
          ConditionExpression: "attribute_not_exists(#n) OR #n < :cap",
          ExpressionAttributeNames: { "#n": "count", "#ttl": TTL_ATTRIBUTE },
          ExpressionAttributeValues: {
            ":one": { N: "1" },
            ":cap": { N: String(limit) },
            ":ttl": { N: String(Math.ceil(this.nowMs() / 1000) + COUNTER_TTL_SECONDS) },
          },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async appendFlag(projectId: string, flag: FlagRecord): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: writeItem({ pk: projectPartition(projectId), sk: `FLAG#${flag.id}` }, flag),
      }),
    );
  }

  async listFlags(projectId: string): Promise<FlagRecord[]> {
    const items = await queryAll(this.client, this.table, projectPartition(projectId), "FLAG#");
    return items.map((i) => readBody<FlagRecord>(i)).filter((f): f is FlagRecord => f !== null);
  }

  async getTimeline(projectId: string): Promise<Timeline | null> {
    const out = await this.client.send(
      new GetItemCommand({
        TableName: this.table,
        Key: toKey({ pk: projectPartition(projectId), sk: "TIMELINE" }),
      }),
    );
    return readBody<Timeline>(out.Item as Item | undefined);
  }

  /** A timeline item. `version` is also a top-level number, so a condition can compare it (REQ-SPC-005). */
  private timelineItem(projectId: string, timeline: Timeline): Item {
    return {
      ...writeItem({ pk: projectPartition(projectId), sk: "TIMELINE" }, timeline),
      version: { N: String(timeline.version) },
    };
  }

  async putTimeline(projectId: string, timeline: Timeline): Promise<void> {
    await this.client.send(
      new PutItemCommand({ TableName: this.table, Item: this.timelineItem(projectId, timeline) }),
    );
  }

  async writeTimeline(
    projectId: string,
    timeline: Timeline,
    expectedVersion: number,
  ): Promise<void> {
    // A project with no stored timeline is at version 0, so the write may also create the item.
    const condition =
      expectedVersion === 0
        ? "attribute_not_exists(sk) OR #v = :expected"
        : "attribute_exists(sk) AND #v = :expected";
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: this.timelineItem(projectId, timeline),
          ConditionExpression: condition,
          ExpressionAttributeNames: { "#v": "version" },
          ExpressionAttributeValues: { ":expected": { N: String(expectedVersion) } },
        }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) throw new VersionConflictError();
      throw error;
    }
  }

  async getIdempotency(scope: string): Promise<IdempotencyRecord | null> {
    const out = await this.client.send(
      new GetItemCommand({ TableName: this.table, Key: toKey({ pk: "IDEMPOTENCY", sk: scope }) }),
    );
    return readBody<IdempotencyRecord>(out.Item as Item | undefined);
  }

  private idempotencyItem(scope: string, record: IdempotencyRecord): Item {
    return {
      ...writeItem({ pk: "IDEMPOTENCY", sk: scope }, record),
      ...ttlAt(record.expiresAt),
      // A top-level attribute lets a transaction condition the finalize on the claim still
      // being pending. Final records carry 0, pending claims carry 1.
      pending: { N: record.pending === true ? "1" : "0" },
    };
  }

  /** The condition shared by the transactional finalize and the standalone finalize. */
  private idempotencyFinalizeCondition() {
    return {
      ConditionExpression: "attribute_not_exists(sk) OR #pending = :pending",
      ExpressionAttributeNames: { "#pending": "pending" },
      ExpressionAttributeValues: { ":pending": { N: "1" } },
    };
  }

  async putIdempotency(scope: string, record: IdempotencyRecord): Promise<void> {
    await this.client.send(
      new PutItemCommand({ TableName: this.table, Item: this.idempotencyItem(scope, record) }),
    );
  }

  /**
   * Compare-and-swap takeover of an expired claim (audit finding 2). The stored body must still be
   * the one the caller read, so two takers cannot both start the paid operation.
   */
  async takeoverIdempotency(
    scope: string,
    expected: IdempotencyRecord,
    record: IdempotencyRecord,
  ): Promise<boolean> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: this.idempotencyItem(scope, record),
          ConditionExpression: "#body = :expectedBody AND #pending = :pending",
          ExpressionAttributeNames: { "#body": "body", "#pending": "pending" },
          ExpressionAttributeValues: {
            ":expectedBody": { S: JSON.stringify(expected) },
            ":pending": { N: expected.pending === true ? "1" : "0" },
          },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async finalizeIdempotency(scope: string, record: IdempotencyRecord): Promise<boolean> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: this.idempotencyItem(scope, record),
          ...this.idempotencyFinalizeCondition(),
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async releaseIdempotency(scope: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteItemCommand({
          TableName: this.table,
          Key: toKey({ pk: "IDEMPOTENCY", sk: scope }),
          ConditionExpression: "#pending = :pending",
          ExpressionAttributeNames: { "#pending": "pending" },
          ExpressionAttributeValues: { ":pending": { N: "1" } },
        }),
      );
    } catch (error) {
      // A completed claim belongs to another writer; it is not ours to remove.
      if (error instanceof ConditionalCheckFailedException) return;
      throw error;
    }
  }

  /**
   * O1: atomic idempotency claim, kept separate from the rest of the repository. A single conditional
   * PutItem with attribute_not_exists(sk) makes two concurrent callers race for one scope: exactly one
   * stores the record and gets null back, every other caller gets the stored record so it can replay
   * that response. The caller checks expiresAt before treating a stored record as a live claim.
   */
  async claimIdempotency(
    scope: string,
    record: IdempotencyRecord,
  ): Promise<IdempotencyRecord | null> {
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.table,
          Item: this.idempotencyItem(scope, record),
          ConditionExpression: "attribute_not_exists(sk)",
        }),
      );
      return null;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return this.getIdempotency(scope);
      throw error;
    }
  }
}

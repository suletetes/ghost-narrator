import {
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  type AttributeValue,
  type DynamoDBClient,
} from "@aws-sdk/client-dynamodb";
import type { Project } from "../../core/src/index";
import { emptyArtifacts, type Artifacts } from "./artifacts";
import type { AnalysisRepository } from "./handler";
import type { BoothCue, BoothPublisher, BoothTimeline } from "./publish";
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

function partition(projectId: string): string {
  return `PROJECT#${projectId}`;
}

function artifactKey(projectId: string): string {
  return `artifacts/${projectId}.json`;
}

function readBody<T>(item: Item | undefined): T | null {
  const body = item?.body?.S;
  return body === undefined ? null : (JSON.parse(body) as T);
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

function itemOf(pk: string, sk: string, record: unknown): Item {
  return { ...keyOf(pk, sk), body: { S: JSON.stringify(record) } };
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
    return readBody<Project>(out.Item as Item | undefined);
  }

  async putProject(project: Project): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: itemOf(PROJECTS, project.id, project),
      }),
    );
  }

  async getArtifacts(projectId: string): Promise<Artifacts> {
    const bytes = await this.store.getBytes(artifactKey(projectId));
    if (bytes === null) return emptyArtifacts();
    return JSON.parse(new TextDecoder().decode(bytes)) as Artifacts;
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
      .map((item) => readBody<StageRecord>(item))
      .filter((record): record is StageRecord => record !== null);
  }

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
    return run?.cancelRequested === true;
  }

  /**
   * Clears the cancel flag the Booth set. The run record is read and written back whole, so a
   * write by the Booth between the read and the write can be lost. The Booth writes the run record
   * only when a run starts or a cancel is requested, so the window is small.
   */
  async clearCancelRequested(projectId: string): Promise<void> {
    const run = await this.readRun(projectId);
    if (run === null || !run.cancelRequested) return;
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: itemOf(partition(projectId), "RUN", { ...run, cancelRequested: false }),
      }),
    );
  }

  /** The whole stored run body. It is kept as read, so a write back does not drop Booth fields. */
  private async readRun(projectId: string): Promise<Record<string, unknown> | null> {
    const out = await this.client.send(
      new GetItemCommand({ TableName: this.table, Key: keyOf(partition(projectId), "RUN") }),
    );
    return readBody<Record<string, unknown>>(out.Item as Item | undefined);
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
      .map((item) => readBody<{ id?: unknown }>(item)?.id)
      .filter((id): id is string => typeof id === "string");
    return new Set(ids);
  }

  async listCues(projectId: string): Promise<BoothCue[]> {
    const items = await queryPrefix(this.client, this.table, partition(projectId), "CUE#");
    return items
      .map((item) => readBody<BoothCue>(item))
      .filter((cue): cue is BoothCue => cue !== null);
  }

  async putCue(projectId: string, cue: BoothCue): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: itemOf(partition(projectId), `CUE#${cue.id}`, cue),
      }),
    );
  }

  async getTimeline(projectId: string): Promise<BoothTimeline | null> {
    const out = await this.client.send(
      new GetItemCommand({ TableName: this.table, Key: keyOf(partition(projectId), "TIMELINE") }),
    );
    return readBody<BoothTimeline>(out.Item as Item | undefined);
  }

  async putTimeline(projectId: string, timeline: BoothTimeline): Promise<void> {
    await this.client.send(
      new PutItemCommand({
        TableName: this.table,
        Item: itemOf(partition(projectId), "TIMELINE", timeline),
      }),
    );
  }
}

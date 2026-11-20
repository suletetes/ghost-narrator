import {
  DeleteItemCommand,
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
} from "@aws-sdk/client-dynamodb";
import {
  draftKey,
  type BoothCue,
  type BoothFlag,
  type BoothPublisher,
  type BoothTimeline,
} from "../../src/publish";

/** A DynamoDB stand-in for the commands the adapters send. Items are kept by pk and sk. */
/** A stored item. The adapters always send pk and sk, so both are typed as present. */
type Item = { pk: { S: string }; sk: { S: string } } & Record<string, { S: string }>;

function conditionFailed(): Error {
  const failed = new Error("The conditional request failed.");
  failed.name = "ConditionalCheckFailedException";
  return failed;
}

export class FakeDynamo {
  readonly items = new Map<string, Item>();

  async send(command: unknown): Promise<unknown> {
    if (command instanceof PutItemCommand) {
      const item = command.input.Item as Item;
      const key = `${item.pk.S}|${item.sk.S}`;
      const condition = command.input.ConditionExpression;
      if (condition === "#version = :stored") {
        // The stored top-level version must equal the version the worker read.
        const stored = (this.items.get(key) as { version?: { N: string } } | undefined)?.version?.N;
        if (stored !== command.input.ExpressionAttributeValues?.[":stored"]?.N) {
          throw conditionFailed();
        }
      } else if (condition === "attribute_not_exists(sk)") {
        if (this.items.has(key)) throw conditionFailed();
      } else if (condition === "#version = :prior") {
        const stored = (this.items.get(key) as { version?: { N: string } } | undefined)?.version?.N;
        if (stored !== command.input.ExpressionAttributeValues?.[":prior"]?.N) {
          throw conditionFailed();
        }
      } else if (condition === "#body = :seen") {
        // The stored body must equal the body the worker read.
        const seen = command.input.ExpressionAttributeValues?.[":seen"]?.S;
        if (this.items.get(key)?.body?.S !== seen) throw conditionFailed();
      } else if (condition !== undefined) {
        throw new Error("Unsupported condition in the fake.");
      }
      this.items.set(key, item);
      return {};
    }
    if (command instanceof GetItemCommand) {
      const key = command.input.Key as Item;
      return { Item: this.items.get(`${key.pk.S}|${key.sk.S}`) };
    }
    if (command instanceof DeleteItemCommand) {
      const key = command.input.Key as Item;
      this.items.delete(`${key.pk.S}|${key.sk.S}`);
      return {};
    }
    if (command instanceof QueryCommand) {
      const values = command.input.ExpressionAttributeValues as Record<string, { S: string }>;
      const pk = values[":pk"]?.S;
      const prefix = values[":sk"]?.S ?? "";
      const found = [...this.items.values()].filter(
        (item) => item.pk.S === pk && item.sk.S.startsWith(prefix),
      );
      return { Items: found };
    }
    throw new Error("Unexpected command in the fake.");
  }
}

export function dynamoFake() {
  const fake = new FakeDynamo();
  return { fake, client: fake as unknown as DynamoDBClient };
}

/** In-memory Booth publisher. It keeps cues and the timeline per project, and counts the writes. */
export function memoryPublisher(initialTimeline: BoothTimeline | null = null) {
  const state = {
    cues: new Map<string, BoothCue>(),
    flags: new Map<string, BoothFlag>(),
    timeline: initialTimeline,
    cueWrites: 0,
    timelineWrites: 0,
  };
  const publisher: BoothPublisher = {
    async listCueIds() {
      return new Set(state.cues.keys());
    },
    async listDrafts() {
      const drafts = new Map<string, BoothCue>();
      for (const cue of state.cues.values()) {
        const key = draftKey(cue);
        if (key !== null && !drafts.has(key)) drafts.set(key, structuredClone(cue));
      }
      return drafts;
    },
    async putCue(_projectId, cue) {
      state.cues.set(cue.id, structuredClone(cue));
      state.cueWrites += 1;
    },
    async replaceDraft(_projectId, cue, storedVersion) {
      if (state.cues.get(cue.id)?.version !== storedVersion) return false;
      state.cues.set(cue.id, structuredClone(cue));
      state.cueWrites += 1;
      return true;
    },
    async listCues() {
      return [...state.cues.values()].map((c) => structuredClone(c));
    },
    async putFlag(_projectId, flag) {
      state.flags.set(flag.id, structuredClone(flag));
    },
    async getTimeline() {
      return state.timeline === null ? null : structuredClone(state.timeline);
    },
    async putTimeline(_projectId, timeline, priorVersion) {
      if ((state.timeline?.version ?? null) !== priorVersion) return false;
      state.timeline = structuredClone(timeline);
      state.timelineWrites += 1;
      return true;
    },
  };
  return { publisher, state };
}

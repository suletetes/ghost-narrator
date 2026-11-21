import {
  ConditionalCheckFailedException,
  DeleteItemCommand,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  TransactWriteItemsCommand,
  TransactionCanceledException,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import type { AttributeValue } from "@aws-sdk/client-dynamodb";

type Item = Record<string, AttributeValue>;

/**
 * An in-memory stand-in for the DynamoDB client, for tests only. It understands the commands the
 * repository sends: put (with the attribute_not_exists condition), get, delete, paged query with
 * an equality or begins_with key condition, the counter update used by the generation cap, and
 * the transactions of conditional puts and deletes (a put with `attribute_exists(sk) AND #v =
 * :expected` or `attribute_not_exists(sk)`, and a delete with `#body = :seen`). It never contacts AWS.
 * A run against a real table is not part of the test suite.
 */
export class FakeDynamo {
  readonly items = new Map<string, Item>();
  private readonly pageSize = 2;

  private static keyOf(key: Record<string, AttributeValue>): string {
    return `${key.pk?.S}\u0000${key.sk?.S}`;
  }

  async send(command: unknown): Promise<unknown> {
    if (command instanceof PutItemCommand) {
      const input = command.input;
      const item = input.Item as Item;
      const id = FakeDynamo.keyOf(item);
      if (input.ConditionExpression === "attribute_not_exists(sk)" && this.items.has(id)) {
        throw new ConditionalCheckFailedException({
          message: "The conditional request failed",
          $metadata: {},
        });
      }
      if (input.ConditionExpression?.includes("#pending")) {
        const stored = this.items.get(id);
        const expected = input.ExpressionAttributeValues?.[":pending"]?.N;
        const missingPasses = input.ConditionExpression.startsWith("attribute_not_exists(sk) OR");
        const passes = stored === undefined ? missingPasses : stored.pending?.N === expected;
        if (!passes) {
          throw new ConditionalCheckFailedException({
            message: "The conditional request failed",
            $metadata: {},
          });
        }
      }
      if (input.ConditionExpression?.includes("#body = :expectedBody")) {
        // Takeover of an expired idempotency claim (audit finding 2): the stored body must still
        // be the exact record the caller read, so two takers race and only one wins.
        const stored = this.items.get(id);
        const expectedBody = input.ExpressionAttributeValues?.[":expectedBody"]?.S;
        if (stored === undefined || stored.body?.S !== expectedBody) {
          throw new ConditionalCheckFailedException({
            message: "The conditional request failed",
            $metadata: {},
          });
        }
      }
      if (
        input.ConditionExpression ===
        "attribute_not_exists(sk) OR attribute_not_exists(#a) OR #a = :inactive"
      ) {
        const stored = this.items.get(id);
        if (stored !== undefined && stored.active !== undefined && stored.active.BOOL !== false) {
          throw new ConditionalCheckFailedException({
            message: "The conditional request failed",
            $metadata: {},
          });
        }
      }
      if (input.ConditionExpression?.includes(":expected")) {
        // "attribute_not_exists(sk) OR #v = :expected" also passes for a missing item.
        const stored = this.items.get(id);
        const expected = input.ExpressionAttributeValues?.[":expected"]?.N;
        const missingPasses = input.ConditionExpression.startsWith("attribute_not_exists(sk) OR");
        const passes = stored === undefined ? missingPasses : stored.version?.N === expected;
        if (!passes) {
          throw new ConditionalCheckFailedException({
            message: "The conditional request failed",
            $metadata: {},
          });
        }
      }
      this.items.set(id, item);
      return {};
    }
    if (command instanceof GetItemCommand) {
      const found = this.items.get(FakeDynamo.keyOf(command.input.Key as Item));
      return found ? { Item: found } : {};
    }
    if (command instanceof DeleteItemCommand) {
      const id = FakeDynamo.keyOf(command.input.Key as Item);
      if (command.input.ConditionExpression?.includes("#pending")) {
        const stored = this.items.get(id);
        const expected = command.input.ExpressionAttributeValues?.[":pending"]?.N;
        if (stored === undefined || stored.pending?.N !== expected) {
          throw new ConditionalCheckFailedException({
            message: "The conditional request failed",
            $metadata: {},
          });
        }
      }
      this.items.delete(id);
      return {};
    }
    if (command instanceof UpdateItemCommand) {
      return this.counterUpdate(command);
    }
    if (command instanceof TransactWriteItemsCommand) {
      return this.transactWrite(command);
    }
    if (command instanceof QueryCommand) {
      const values = command.input.ExpressionAttributeValues ?? {};
      const pk = values[":pk"]?.S;
      const prefix = values[":sk"]?.S;
      const matches = [...this.items.values()]
        .filter((i) => i.pk?.S === pk)
        .filter((i) => prefix === undefined || (i.sk?.S ?? "").startsWith(prefix))
        .sort((a, b) => (a.sk?.S ?? "").localeCompare(b.sk?.S ?? ""));
      const start = Number(command.input.ExclusiveStartKey?.nextIndex?.N ?? 0);
      const page = matches.slice(start, start + this.pageSize);
      const more = start + this.pageSize < matches.length;
      return {
        Items: page,
        ...(more ? { LastEvaluatedKey: { nextIndex: { N: String(start + this.pageSize) } } } : {}),
      };
    }
    throw new Error("FakeDynamo: unexpected command");
  }

  /**
   * Handles a transaction of puts, deletes and counter updates (the generation-cap transaction).
   * A versioned put needs its stored item to exist with the `version` the condition names. An
   * `attribute_not_exists(sk)` put needs no stored item. A conditional delete with `#body = :seen`
   * needs a stored item whose body equals the expected value. A counter update needs its current
   * value below `:cap`. All conditions are checked before any action is applied, so one failure
   * cancels the whole transaction with ConditionalCheckFailed, as DynamoDB does.
   */
  private transactWrite(command: TransactWriteItemsCommand): unknown {
    const actions = (command.input.TransactItems ?? []).map((t) => {
      if (t.Put) return { kind: "put" as const, action: t.Put };
      if (t.Delete) return { kind: "delete" as const, action: t.Delete };
      if (t.Update) return { kind: "update" as const, action: t.Update };
      throw new Error("FakeDynamo: unsupported transaction action");
    });
    const keyOfAction = (kind: "put" | "delete" | "update", action: unknown): string =>
      FakeDynamo.keyOf(
        (kind === "put" ? (action as { Item: Item }).Item : (action as { Key: Item }).Key) as Item,
      );
    const cancelled = actions.map(({ kind, action }) => {
      const id = keyOfAction(kind, action);
      const stored = this.items.get(id);
      let ok = true;
      if (kind === "update") {
        const name = action.ExpressionAttributeNames?.["#n"] ?? "count";
        const cap = Number(action.ExpressionAttributeValues?.[":cap"]?.N ?? 0);
        const count = Number(stored?.[name]?.N ?? 0);
        ok = stored === undefined ? 0 < cap : count < cap;
      } else if (kind === "delete") {
        if (action.ConditionExpression !== undefined) {
          const expected = action.ExpressionAttributeValues?.[":seen"]?.S;
          ok = stored !== undefined && expected !== undefined && stored.body?.S === expected;
        }
      } else if (action.ConditionExpression === "attribute_not_exists(sk)") {
        ok = stored === undefined;
      } else if (action.ConditionExpression?.includes("#pending")) {
        const expected = action.ExpressionAttributeValues?.[":pending"]?.N;
        const missingPasses = action.ConditionExpression.startsWith("attribute_not_exists(sk) OR");
        ok = stored === undefined ? missingPasses : stored.pending?.N === expected;
      } else if (action.ConditionExpression?.includes(":expected")) {
        const expected = action.ExpressionAttributeValues?.[":expected"]?.N;
        ok = stored !== undefined && stored.version?.N === expected;
      }
      return ok ? { Code: "None" } : { Code: "ConditionalCheckFailed" };
    });
    if (cancelled.some((c) => c.Code !== "None")) {
      throw new TransactionCanceledException({
        message: "Transaction cancelled",
        $metadata: {},
        CancellationReasons: cancelled,
      });
    }
    for (const { kind, action } of actions) {
      const id = keyOfAction(kind, action);
      if (kind === "put") {
        this.items.set(id, action.Item as Item);
      } else if (kind === "delete") {
        this.items.delete(id);
      } else {
        const stored = this.items.get(id);
        const name = action.ExpressionAttributeNames?.["#n"] ?? "count";
        const count = Number(stored?.[name]?.N ?? 0);
        const ttlName = action.ExpressionAttributeNames?.["#ttl"];
        const ttlValue = action.ExpressionAttributeValues?.[":ttl"];
        const ttl =
          ttlName === undefined || ttlValue === undefined
            ? {}
            : { [ttlName]: stored?.[ttlName] ?? ttlValue };
        this.items.set(id, {
          ...(action.Key as Item),
          [name]: { N: String(count + 1) },
          ...ttl,
        });
      }
    }
    return {};
  }

  /** Handles the counter claim (`ADD #n :one`) and the launch-failure refund (`ADD #n :minusOne`). */
  private counterUpdate(command: UpdateItemCommand): unknown {
    const input = command.input;
    const key = FakeDynamo.keyOf(input.Key as Item);
    const name = input.ExpressionAttributeNames?.["#n"] ?? "count";
    const minus = Number(input.ExpressionAttributeValues?.[":minusOne"]?.N ?? 0);
    if (minus !== 0) {
      // A generation-slot refund (audit finding 4): decrement, never below zero.
      const stored = this.items.get(key);
      const count = Number(stored?.[name]?.N ?? 0);
      if (stored === undefined || count <= 0) {
        throw new ConditionalCheckFailedException({
          message: "The conditional request failed",
          $metadata: {},
        });
      }
      this.items.set(key, { ...stored, [name]: { N: String(count - 1) } });
      return {};
    }
    const cap = Number(input.ExpressionAttributeValues?.[":cap"]?.N ?? 0);
    const current = this.items.get(key);
    const count = Number(current?.[name]?.N ?? 0);
    if (current !== undefined && !(count < cap)) {
      throw new ConditionalCheckFailedException({
        message: "The conditional request failed",
        $metadata: {},
      });
    }
    if (current === undefined && !(0 < cap)) {
      throw new ConditionalCheckFailedException({
        message: "The conditional request failed",
        $metadata: {},
      });
    }
    // `SET #ttl = if_not_exists(#ttl, :ttl)` keeps the first expiry the counter got.
    const ttlName = input.ExpressionAttributeNames?.["#ttl"];
    const ttlValue = input.ExpressionAttributeValues?.[":ttl"];
    const ttl =
      ttlName === undefined || ttlValue === undefined
        ? {}
        : { [ttlName]: current?.[ttlName] ?? ttlValue };
    this.items.set(key, { ...(input.Key as Item), [name]: { N: String(count + 1) }, ...ttl });
    return {};
  }
}

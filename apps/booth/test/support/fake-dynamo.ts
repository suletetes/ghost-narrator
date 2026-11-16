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
 * the transaction of conditional cue puts (`attribute_exists(sk) AND #v = :expected`). It never
 * contacts AWS. A run against a real table is not part of the test suite.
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
      this.items.delete(FakeDynamo.keyOf(command.input.Key as Item));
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
   * Handles a transaction of puts. A versioned put needs its stored item to exist with the
   * `version` the condition names. An `attribute_not_exists(sk)` put needs no stored item. A put
   * with no condition always passes. If any put fails, nothing is written and the transaction is
   * cancelled with ConditionalCheckFailed, as DynamoDB does.
   */
  private transactWrite(command: TransactWriteItemsCommand): unknown {
    const puts = (command.input.TransactItems ?? []).map((t) => {
      if (!t.Put) throw new Error("FakeDynamo: only Put is supported in a transaction");
      return t.Put;
    });
    const cancelled = puts.map((put) => {
      const stored = this.items.get(FakeDynamo.keyOf(put.Item as Item));
      let ok = true;
      if (put.ConditionExpression === "attribute_not_exists(sk)") {
        ok = stored === undefined;
      } else if (put.ConditionExpression?.includes(":expected")) {
        const expected = put.ExpressionAttributeValues?.[":expected"]?.N;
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
    for (const put of puts) this.items.set(FakeDynamo.keyOf(put.Item as Item), put.Item as Item);
    return {};
  }

  /** Handles `ADD #n :one` guarded by `attribute_not_exists(#n) OR #n < :cap`, the only update used. */
  private counterUpdate(command: UpdateItemCommand): unknown {
    const input = command.input;
    const key = FakeDynamo.keyOf(input.Key as Item);
    const name = input.ExpressionAttributeNames?.["#n"] ?? "count";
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

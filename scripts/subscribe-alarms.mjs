#!/usr/bin/env node
// Finds the WorkerFailure SNS topic and subscribes an email to it. The subscription must still be
// confirmed by clicking the link in the AWS confirmation email; this script does not and cannot
// confirm it for you. No AWS mutation is made unless --apply is passed.
//
//   node scripts/subscribe-alarms.mjs --email you@example.com --dry-run
//   node scripts/subscribe-alarms.mjs --email you@example.com --apply
//
// Requires AWS credentials in the shell (the infrastructure account). It does not print keys.
import { execFileSync } from "node:child_process";

const argv = process.argv.slice(2);
const valueOf = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

const email = valueOf("--email");
const dryRun = argv.includes("--dry-run");
const apply = argv.includes("--apply");

if (!email || !email.includes("@")) {
  console.error("Pass a valid --email address. See the header of this file.");
  process.exit(1);
}
if (dryRun === apply) {
  console.error("Choose exactly one of --dry-run or --apply.");
  process.exit(1);
}

const masked = email.replace(/^(.).*@/, "$1***@");

if (dryRun) {
  console.log("Dry run. No AWS call will be made.");
  console.log(
    "1) aws sns list-topics --query \"Topics[?contains(TopicArn,'WorkerFailureTopic')].TopicArn\" --output text",
  );
  console.log("2) aws sns list-subscriptions-by-topic --topic-arn <arn> --output json");
  console.log(
    `3) aws sns subscribe --topic-arn <arn> --protocol email --notification-endpoint ${masked}`,
  );
  console.log("4) Open the confirmation email and click Confirm subscription.");
  process.exit(0);
}

const aws = (args) => execFileSync("aws", args, { encoding: "utf8" }).trim();
const arns = aws([
  "sns",
  "list-topics",
  "--query",
  "Topics[?contains(TopicArn,'WorkerFailureTopic')].TopicArn",
  "--output",
  "text",
])
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean);

if (arns.length !== 1) {
  console.error(
    `Expected one WorkerFailureTopic, found ${arns.length}. Pass --topic-arn explicitly.`,
  );
  process.exit(1);
}
const topicArn = arns[0];
const existing = aws([
  "sns",
  "list-subscriptions-by-topic",
  "--topic-arn",
  topicArn,
  "--output",
  "json",
]);
const subs = JSON.parse(existing || "{}").Subscriptions ?? [];
if (subs.some((s) => s.Endpoint === email && s.SubscriptionArn !== "PendingConfirmation")) {
  console.log(`${masked} is already subscribed and confirmed.`);
  process.exit(0);
}

const result = aws([
  "sns",
  "subscribe",
  "--topic-arn",
  topicArn,
  "--protocol",
  "email",
  "--notification-endpoint",
  email,
  "--output",
  "json",
]);
const arn = JSON.parse(result).SubscriptionArn ?? "PendingConfirmation";
console.log(`Subscribed ${masked} (${arn}). Confirm via the AWS email before this is active.`);

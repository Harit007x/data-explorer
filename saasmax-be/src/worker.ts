// The worker: takes trip batches off the queue and inserts the valid rows into ClickHouse.
// Runs until stopped (Ctrl+C). Separate from the API, so ingestion never slows down requests.
//
//   pnpm worker
import "dotenv-flow/config";
import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  type Message,
  ReceiveMessageCommand,
} from "@aws-sdk/client-sqs";
import { db } from "./lib/clickhouse";
import { queueUrl, sqs } from "./lib/sqs";
import { type RawTrip, type Trip, toTrip } from "./ingest/trip";

const MAX_TRIES = 5; // must match maxReceiveCount in elasticmq.conf; after that the batch goes to the DLQ
const MAX_WAIT_SECONDS = 60;

let running = true;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Check every row, insert the good ones, then delete the message so it isn't sent again. */
const handleBatch = async (message: Message) => {
  const { month, rows } = JSON.parse(message.Body ?? "") as { month: string; rows: RawTrip[] };

  const good: Trip[] = [];
  const rejected: Record<string, number> = {};
  for (const raw of rows) {
    const result = toTrip(raw, month);
    if (result.ok) good.push(result.trip);
    else rejected[result.reason] = (rejected[result.reason] ?? 0) + 1;
  }

  if (good.length) await db.insert({ table: "trips", values: good, format: "JSONEachRow" });
  await sqs.send(
    new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: message.ReceiptHandle })
  );

  const rejectedCount = rows.length - good.length;
  console.log(
    `✅ inserted ${good.length}, rejected ${rejectedCount}`,
    rejectedCount ? rejected : ""
  );
};

/** The batch failed. Leave it on the queue and make it come back later: 2s, 4s, 8s, 16s… */
const retryLater = async (message: Message, err: unknown) => {
  const tries = Number(message.Attributes?.ApproximateReceiveCount ?? 1);
  const waitSeconds = Math.min(2 ** tries, MAX_WAIT_SECONDS);
  // Connection errors have no message, only a code like ECONNREFUSED.
  const reason = (err as Error).message || (err as { code?: string }).code || String(err);
  const next = tries < MAX_TRIES ? `retry in ${waitSeconds}s` : "moving to the dead-letter queue";
  console.error(`⚠️  batch failed (try ${tries}/${MAX_TRIES}), ${next}: ${reason}`);

  await sqs
    .send(
      new ChangeMessageVisibilityCommand({
        QueueUrl: queueUrl,
        ReceiptHandle: message.ReceiptHandle,
        VisibilityTimeout: waitSeconds,
      })
    )
    .catch(() => {}); // if this fails too, the message still comes back after the queue's default 30s
};

const main = async () => {
  console.log("👷 Worker started, waiting for batches…");

  while (running) {
    let messages: Message[] = [];
    try {
      const response = await sqs.send(
        new ReceiveMessageCommand({
          QueueUrl: queueUrl,
          MaxNumberOfMessages: 10,
          WaitTimeSeconds: 20, // wait up to 20s for messages instead of asking again and again
          MessageSystemAttributeNames: ["ApproximateReceiveCount"], // how many times we've tried
        })
      );
      messages = response.Messages ?? [];
    } catch (err) {
      console.error("⚠️  can't reach the queue, trying again in 5s:", (err as Error).message);
      await sleep(5000);
      continue;
    }

    for (const message of messages) {
      try {
        await handleBatch(message);
      } catch (err) {
        await retryLater(message, err);
      }
    }
  }

  await db.close();
  console.log("👋 Worker stopped");
};

process.on("SIGINT", () => {
  console.log("🛑 Stopping after the current batch…");
  running = false;
});

main().catch(err => {
  console.error("❌ Worker crashed:", err);
  process.exitCode = 1;
});

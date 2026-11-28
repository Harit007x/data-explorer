// Replays the held-back trips (from STREAM_FROM_DAY on) to SQS as a live stream.
// Adds a few duplicate and broken rows on purpose, so the worker has something to reject.
//
//   pnpm producer                          500 rows per second, 100 rows per batch (5 batches per second)
//   ROWS_PER_SECOND=2000 pnpm producer     faster
import "dotenv-flow/config";
import { SendMessageCommand } from "@aws-sdk/client-sqs";
import { streamFromDay } from "../lib/config";
import { DEFAULT_FILE, ensureTripsFile, openParquet, streamStart } from "../lib/parquet";
import { queueUrl, sqs } from "../lib/sqs";
import type { RawTrip } from "../ingest/trip";

const FILE = process.argv[2] ?? DEFAULT_FILE;
const ROWS_PER_SECOND = Number(process.env.ROWS_PER_SECOND) || 500; // total speed of the stream
const ROWS_PER_BATCH = Number(process.env.ROWS_PER_BATCH) || 100; // rows in one queue message
const CHUNK_ROWS = 100_000;
const DUPLICATE_CHANCE = 0.01;
const BROKEN_CHANCE = 0.01;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** "2024-01-25 08:02:11", or "" if the pickup is missing. */
const pickupText = (row: RawTrip) => {
  const pickup = row.tpep_pickup_datetime;
  return pickup instanceof Date ? pickup.toISOString().slice(0, 19).replace("T", " ") : "";
};

/** A copy of the row with one field broken. */
const breakRow = (row: RawTrip): RawTrip => {
  const broken = { ...row };
  if (Math.random() < 0.5) delete broken.PULocationID;
  else broken.fare_amount = "not-a-number";
  return broken;
};

/** JSON can't hold BigInt (Parquet gives some numbers as 1n), so send those as normal numbers. */
const toJson = (value: unknown) =>
  JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? Number(v) : v));

const main = async () => {
  await ensureTripsFile(FILE);
  const { month, totalRows, readRows } = await openParquet(FILE);
  const streamFrom = streamStart(month, streamFromDay());
  console.log(
    `▶️  Streaming trips from ${streamFrom} at ${ROWS_PER_SECOND} rows/sec, ${ROWS_PER_BATCH} rows per batch`
  );
  console.log("⏩ Skipping the trips loaded at the start (about 30s)…");

  let batch: RawTrip[] = [];
  let sentRows = 0;
  let sentBatches = 0;

  const sendBatch = async () => {
    await sqs.send(
      new SendMessageCommand({ QueueUrl: queueUrl, MessageBody: toJson({ month, rows: batch }) })
    );
    sentRows += batch.length;
    sentBatches++;
    if (sentBatches % 50 === 0) console.log(`  sent ${sentRows.toLocaleString()} rows`);
    batch = [];
    await sleep((ROWS_PER_BATCH / ROWS_PER_SECOND) * 1000); // 100 / 500 = wait 0.2s between batches
  };

  for (let rowStart = 0; rowStart < totalRows; rowStart += CHUNK_ROWS) {
    const rows = await readRows(rowStart, Math.min(rowStart + CHUNK_ROWS, totalRows));

    for (const row of rows) {
      if (pickupText(row) < streamFrom) continue; // already loaded at the start

      batch.push(row);
      if (Math.random() < DUPLICATE_CHANCE) batch.push(row);
      if (Math.random() < BROKEN_CHANCE) batch.push(breakRow(row));

      if (batch.length >= ROWS_PER_BATCH) await sendBatch();
    }
  }
  if (batch.length) await sendBatch();

  console.log(`✅ Done: sent ${sentRows.toLocaleString()} rows in ${sentBatches} batches`);
};

main().catch(err => {
  console.error("❌ Producer failed:", err);
  process.exitCode = 1;
});

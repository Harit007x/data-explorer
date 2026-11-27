// First bulk load: reads one month's Parquet file into `trips`.
// Days from STREAM_FROM_DAY on are held back for the producer to stream in live.
//
//   pnpm load:initial                                  (default file)
//   pnpm load:initial data/yellow_tripdata_2024-02.parquet
import "dotenv-flow/config";
import { db } from "../lib/clickhouse";
import { streamFromDay } from "../lib/config";
import { DEFAULT_FILE, openParquet, streamStart } from "../lib/parquet";
import { toTrip, type Trip } from "../ingest/trip";

const FILE = process.argv[2] ?? DEFAULT_FILE;
const CHUNK_ROWS = 100_000;

const main = async () => {
  const { month, totalRows, readRows } = await openParquet(FILE);
  const streamFrom = streamStart(month, streamFromDay());
  console.log(`📂 ${FILE}: ${totalRows.toLocaleString()} rows, month ${month}`);

  let loaded = 0;
  let heldBack = 0;
  const rejected: Record<string, number> = {};

  for (let rowStart = 0; rowStart < totalRows; rowStart += CHUNK_ROWS) {
    const rowEnd = Math.min(rowStart + CHUNK_ROWS, totalRows);
    const rows = await readRows(rowStart, rowEnd);

    const values: Trip[] = [];
    for (const raw of rows) {
      const result = toTrip(raw, month);
      if (!result.ok) rejected[result.reason] = (rejected[result.reason] ?? 0) + 1;
      else if (result.trip.pickup_at >= streamFrom) heldBack++;
      else values.push(result.trip);
    }

    if (values.length) await db.insert({ table: "trips", values, format: "JSONEachRow" });
    loaded += values.length;
    console.log(`  ${rowEnd.toLocaleString()} / ${totalRows.toLocaleString()} read`);
  }

  const rejectedTotal = Object.values(rejected).reduce((a, b) => a + b, 0);
  console.log(`✅ Loaded ${loaded.toLocaleString()}`);
  console.log(`⏸️  Held back for streaming (from ${streamFrom}): ${heldBack.toLocaleString()}`);
  console.log(`🚫 Rejected ${rejectedTotal.toLocaleString()}`, rejected);
};

main()
  .catch(err => {
    console.error("❌ Load failed:", err);
    process.exitCode = 1;
  })
  .finally(() => db.close());

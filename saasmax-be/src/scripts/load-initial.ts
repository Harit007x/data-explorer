// First bulk load: reads one month's Parquet file into `trips`.
// Days from STREAM_FROM_DAY on are held back for the producer to stream in live.
//
//   pnpm load:initial                                  (default file below)
//   pnpm load:initial data/yellow_tripdata_2024-02.parquet
import "dotenv-flow/config";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { parquetMetadataAsync, parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import { db } from "../lib/clickhouse";
import { toTrip, type Trip } from "../ingest/trip";

const FILE = process.argv[2] ?? "data/yellow_tripdata_2024-01.parquet";
const CHUNK_ROWS = 100_000;
const STREAM_FROM_DAY = 25;

const main = async () => {
  // The month comes from the file name, e.g. "yellow_tripdata_2024-01.parquet" → "2024-01".
  const month = basename(FILE).match(/(\d{4}-\d{2})\.parquet$/)?.[1];
  if (!month) throw new Error(`Can't read the month from the file name: ${FILE}`);
  const streamFrom = `${month}-${STREAM_FROM_DAY} 00:00:00`;

  // The whole file (~50 MB) as an ArrayBuffer, which hyparquet reads directly.
  const buf = await readFile(FILE);
  const file = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const totalRows = Number((await parquetMetadataAsync(file)).num_rows);
  console.log(`📂 ${FILE}: ${totalRows.toLocaleString()} rows, month ${month}`);

  let loaded = 0;
  let heldBack = 0;
  const rejected: Record<string, number> = {};

  for (let rowStart = 0; rowStart < totalRows; rowStart += CHUNK_ROWS) {
    const rowEnd = Math.min(rowStart + CHUNK_ROWS, totalRows);
    const rows = await parquetReadObjects({ file, compressors, rowStart, rowEnd });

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

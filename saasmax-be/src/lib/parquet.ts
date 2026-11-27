// Reads a monthly trips Parquet file. Used by the initial load and the producer.
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { parquetMetadataAsync, parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import type { RawTrip } from "../ingest/trip";

export const DEFAULT_FILE = "data/yellow_tripdata_2024-01.parquet";

export const openParquet = async (path: string) => {
  // The month comes from the file name, e.g. "yellow_tripdata_2024-01.parquet" → "2024-01".
  const month = basename(path).match(/(\d{4}-\d{2})\.parquet$/)?.[1];
  if (!month) throw new Error(`Can't read the month from the file name: ${path}`);

  // The whole file (~50 MB) as an ArrayBuffer, which hyparquet reads directly.
  const buf = await readFile(path);
  const file = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const totalRows = Number((await parquetMetadataAsync(file)).num_rows);

  const readRows = (rowStart: number, rowEnd: number): Promise<RawTrip[]> =>
    parquetReadObjects({ file, compressors, rowStart, rowEnd });

  return { month, totalRows, readRows };
};

/** "2024-01" + 25 → "2024-01-25 00:00:00": where the live stream starts. */
export const streamStart = (month: string, day: number) =>
  `${month}-${String(day).padStart(2, "0")} 00:00:00`;

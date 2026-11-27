// ClickHouse clients for the whole process (API, worker or script).
import { ClickHouseLogLevel, createClient } from "@clickhouse/client";
import { clickhouseConfig, explorerConfig } from "./config";

const shared = {
  // Return counts as numbers, not strings.
  clickhouse_settings: { output_format_json_quote_64bit_integers: 0 },
  // Errors are thrown to our code and logged there; don't also print the library's long dump.
  log: { level: ClickHouseLogLevel.OFF },
} as const;

/** Full access: our own code (loader, worker, dashboard queries). */
export const db = createClient({ ...clickhouseConfig(), ...shared });

/** Read-only, limited user: runs SQL written by the AI. */
export const explorerDb = createClient({ ...explorerConfig(), ...shared });

export const queryRows = async <T>(query: string) =>
  (await db.query({ query, format: "JSONEachRow" })).json<T>();

// One ClickHouse client for the whole process (API, worker or script).
import { createClient } from "@clickhouse/client";
import { clickhouseConfig } from "./config";

export const db = createClient({
  ...clickhouseConfig(),
  // Return counts as numbers, not strings.
  clickhouse_settings: { output_format_json_quote_64bit_integers: 0 },
});

export const queryRows = async <T>(query: string) =>
  (await db.query({ query, format: "JSONEachRow" })).json<T>();

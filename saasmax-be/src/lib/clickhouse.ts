// One ClickHouse client for the whole process (API, worker or script).
import { createClient } from "@clickhouse/client";
import { clickhouseConfig } from "./config";

export const db = createClient(clickhouseConfig());

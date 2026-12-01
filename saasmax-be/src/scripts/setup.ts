// One-time setup, run by `docker compose up`: tables → zone names → trips file → initial load.
// Each step is skipped when it's already done, so running it again is safe.
//
//   pnpm db:setup
import "dotenv-flow/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@clickhouse/client";
import { db } from "../lib/clickhouse";
import { clickhouseConfig, explorerConfig } from "../lib/config";
import { DEFAULT_FILE, ensureTripsFile } from "../lib/parquet";
import { loadInitial } from "./load-initial";

const SCHEMA_FILE = path.resolve(__dirname, "../../src/db/schema.sql");
const ZONES_URL = "https://d37ci6vzurychx.cloudfront.net/misc/taxi_zone_lookup.csv";

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const rowCount = async (table: string) => {
  const result = await db.query({
    query: `SELECT count() AS n FROM ${table}`,
    format: "JSONEachRow",
  });
  const [row] = await result.json<{ n: number }>();
  return Number(row.n);
};

const waitForClickHouse = async () => {
  for (let i = 0; i < 60; i++) {
    if ((await db.ping()).success) return;
    await sleep(1000);
  }
  throw new Error("ClickHouse didn't start within 60 seconds.");
};

/** Creates our database. Docker makes it on start; ClickHouse Cloud starts with only "default". */
const createDatabase = async () => {
  const { database, ...connection } = clickhouseConfig();
  const server = createClient(connection);
  await server.command({ query: `CREATE DATABASE IF NOT EXISTS ${database}` });
  await server.close();
};

/** Runs schema.sql one statement at a time (every statement in it is safe to run again). */
const createTables = async () => {
  const explorerPassword = explorerConfig().password.replaceAll("\\", "\\\\").replaceAll("'", "\\'");
  const sql = await readFile(SCHEMA_FILE, "utf8");
  const statements = sql
    .split("\n")
    .filter(line => !line.trim().startsWith("--")) // drop comment lines
    .join("\n")
    .split(";")
    .map(statement => statement.trim())
    .filter(Boolean)
    .map(statement => statement.replace("{explorer_password}", explorerPassword));
  for (const statement of statements) await db.command({ query: statement });
};

const main = async () => {
  console.log("⏳ Waiting for ClickHouse…");
  await waitForClickHouse();

  await createDatabase();
  console.log("🧱 Creating tables, the read-only user and the log table…");
  await createTables();

  if ((await rowCount("zones")) === 0) {
    console.log("🗺️  Loading zone names…");
    await db.command({
      query: `INSERT INTO zones SELECT LocationID, Borough, Zone, service_zone
              FROM url('${ZONES_URL}', 'CSVWithNames')`,
    });
  }

  if ((await rowCount("trips")) === 0) {
    await ensureTripsFile(DEFAULT_FILE);
    console.log("🚕 Loading the initial trips…");
    await loadInitial(DEFAULT_FILE);
  }

  console.log(
    `✅ Setup done: ${(await rowCount("trips")).toLocaleString("en-US")} trips, ${await rowCount("zones")} zones`
  );
};

main()
  .catch(err => {
    console.error("❌ Setup failed:", err);
    process.exitCode = 1;
  })
  .finally(() => db.close());

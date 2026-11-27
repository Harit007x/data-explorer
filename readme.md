# Data Explorer

Ask questions about NYC taxi trips in plain English and get a chart and a short answer.

## Status

| Part                    | State                                                |
| ----------------------- | ---------------------------------------------------- |
| 1. Ingestion pipeline   | Initial load done                                    |
| 2. Database and queries | Done: ClickHouse, 3 queries, 1 measured optimisation |
| 3. AI query layer       | To do                                                |
| 4. Frontend             | Dashboard with live data done. Chat page: to do      |
| 5. Cost and scale notes | To do                                                |

## Setup

Requirements: Docker, Node 22+, pnpm.

```bash
# 1. Start ClickHouse and ElasticMQ (SQS)
docker compose up -d

# 2. Create the tables
docker exec -i clickhouse clickhouse-client --user admin --password admin \
  --database analytics --multiquery < saasmax-be/src/db/schema.sql

# 3. Load the zone names
docker exec clickhouse clickhouse-client --user admin --password admin --database analytics --query "
  INSERT INTO zones SELECT LocationID, Borough, Zone, service_zone
  FROM url('https://d37ci6vzurychx.cloudfront.net/misc/taxi_zone_lookup.csv', 'CSVWithNames')"

# 4. Download the trips and load Jan 1–24 (Jan 25–31 is kept for the live stream)
mkdir -p saasmax-be/data
curl -o saasmax-be/data/yellow_tripdata_2024-01.parquet \
  https://d37ci6vzurychx.cloudfront.net/trip-data/yellow_tripdata_2024-01.parquet
cd saasmax-be && pnpm install && cp .env.example .env && pnpm load:initial

# 5. Run the API (http://localhost:5000) and the web app (http://localhost:5173)
pnpm dev                              # in saasmax-be
cd ../saasmax-fe && pnpm install && pnpm dev
```

## Dataset

NYC yellow taxi trips, **January 2024** (2,964,624 rows), plus the taxi zone lookup.

**Row rules.** A row is kept only if it passes all of these. Failing rows are counted and skipped, never fatal.

| A valid row must have                                                     | Rows failing (first rule failed) |
| ------------------------------------------------------------------------- | -------------------------------- |
| Pickup in the file's month                                                | 18                               |
| Fare and total of 0 or more                                               | 37,567                           |
| Distance above 0                                                          | 56,948                           |
| Distance of 100 miles or less                                             | 56                               |
| Dropoff after pickup                                                      | 112                              |
| Times, zones, fare, tip, total, distance, vendor and payment type present | 0                                |

Rows with no `passenger_count` / `RatecodeID` are kept: they are ~140k real flex-fare trips. Dropping refunds means revenue is gross, not net.

**Trip ID.** There is no unique ID, so `trip_id` = sha256 of vendor, pickup time, dropoff time, pickup zone, dropoff zone, distance and fare. Rows are checked first and hashed after (`src/ingest/trip.ts`), so the same trip always gets the same ID.

**Result of the initial load:** 2,183,764 trips loaded (Jan 1–24), 686,159 kept for the stream, 94,701 rejected, 0 duplicate IDs.

## Database: ClickHouse

**Why:** Every question here reads a few columns across millions of rows. ClickHouse stores data by column, so it reads only what a query needs, and it handles continuous small inserts. It also has read-only users and limits on rows and run time, which the AI guardrails can use.

**Why not Postgres:** it reads whole rows, which is slower for this kind of analytics. **Why not DuckDB:** only one process can write at a time.

**Limits:**
- Slow at fetching or updating single rows. This app doesn't need that.
- Duplicates are removed in the background, not on insert (see below).
- Joins are fine for small lookup tables like `zones`, but weaker than in Postgres for big ones.

## Design trade-offs

| Decision                                               | Why                                                                 | Trade-off                                                                                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `ReplacingMergeTree`, sorted by `(pickup_at, trip_id)` | A duplicate trip has the same `trip_id`, so only one copy is kept   | Copies are removed by background merges at no fixed time, so queries use `FINAL`, which costs extra reading while unmerged parts exist |
| Partition by month                                     | Old months stop changing; queries on a date range skip other months | Only helps when data covers many months                                                                                                |

## Queries

All three are in `saasmax-be/src/controllers/insights.controller.ts`, served under `/api/insights/*`, and shown on the dashboard.

1. Average trip distance and fare by hour of day: `/hourly`
2. Top 10 pickup zones by total revenue: `/top-zones`
3. Day-over-day trip count and % change: `/daily` (uses `lagInFrame`)

## Optimisation: top 10 pickup zones by revenue

The query returns 10 rows but added up all 2.18M trips on every request.

**What helped: pre-aggregation.** A small table `zone_daily` holds totals per day and pickup zone (~5.3k rows). A materialized view rebuilds it from `trips FINAL` every minute. The query adds up these totals instead of the trips.

|                             | Time  | Rows read | Data read |
| --------------------------- | ----- | --------- | --------- |
| Before (scan `trips FINAL`) | 37 ms | 2,184,029 | 20.8 MB   |
| After (read `zone_daily`)   | 3 ms  | 5,576     | 146 KB    |

Same result, checked row by row. Median of 5 runs from `system.query_log`.

**Why rebuild every minute instead of updating on every insert:** updating on insert would add duplicate trips into the totals, because `FINAL` doesn't apply there. **Trade-off:** totals can be up to 1 minute old, and each rebuild scans all trips.

## Cost and scale notes

_To do (Part 5)._

## What I'd do with more time

- Force ClickHouse to merge parts on a schedule, so `FINAL` stays cheap. Measured: 0.06 s / 185 MB with 4 parts vs 0.02 s / 35 MB with 1 part.
- Store `trip_id` as a 128-bit number instead of 64-character text, so the duplicate check reads about 4x less.

## Repo layout

```
docker-compose.yaml          ClickHouse + ElasticMQ
saasmax-be/                  API (Express + TypeScript)
  src/db/schema.sql            tables and the zone_daily view
  src/ingest/trip.ts           row rules + trip ID
  src/scripts/load-initial.ts  initial Parquet load
  src/controllers/             stats and insights endpoints
saasmax-fe/                  Web app (React + Vite)
  src/services/, src/hooks/    API calls and data hooks
  src/pages/dashboard/         stats tiles, charts, top zones table
```

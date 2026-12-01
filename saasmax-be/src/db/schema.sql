CREATE TABLE IF NOT EXISTS trips
(
    trip_id         String,
    vendor_id       UInt8,
    pickup_at       DateTime,
    dropoff_at      DateTime,
    pu_zone_id      UInt16,
    do_zone_id      UInt16,
    passenger_count Nullable(UInt8),
    ratecode_id     Nullable(UInt8),
    payment_type    UInt8,
    trip_distance   Float32,
    fare_amount     Decimal(10, 2),
    tip_amount      Decimal(10, 2),
    total_amount    Decimal(10, 2),
    ingested_at     DateTime DEFAULT now()
)
ENGINE = ReplacingMergeTree
PARTITION BY toYYYYMM(pickup_at)
ORDER BY (pickup_at, trip_id);

CREATE TABLE IF NOT EXISTS zones
(
    zone_id      UInt16,
    borough      String,
    zone         String,
    service_zone String
)
ENGINE = MergeTree
ORDER BY zone_id;

-- Pre-aggregated totals per day and pickup zone, for the top-zones query.
CREATE TABLE IF NOT EXISTS zone_daily
(
    day        Date,
    pu_zone_id UInt16,
    trips      UInt64,
    revenue    Decimal(38, 2)
)
ENGINE = MergeTree
ORDER BY (day, pu_zone_id);

-- Rebuilds zone_daily from trips FINAL every minute, so duplicates are never counted.
CREATE MATERIALIZED VIEW IF NOT EXISTS zone_daily_mv
REFRESH EVERY 1 MINUTE TO zone_daily
AS SELECT
    toDate(pickup_at) AS day,
    pu_zone_id,
    count()           AS trips,
    sum(total_amount) AS revenue
FROM trips FINAL
GROUP BY day, pu_zone_id;

-- One row per question asked in the chat: what happened and how many tokens it used.
CREATE TABLE IF NOT EXISTS llm_log
(
    asked_at      DateTime DEFAULT now(),
    question      String,
    status        LowCardinality(String),  -- answered, blocked, cannot_answer, error
    sql           String,
    result_rows   UInt32,
    input_tokens  UInt32,
    output_tokens UInt32,
    duration_ms   UInt32,
    model         LowCardinality(String)
)
ENGINE = MergeTree
ORDER BY asked_at;

-- Added for prompt caching: prompt tokens read from / written to Claude's cache.
ALTER TABLE llm_log ADD COLUMN IF NOT EXISTS cache_read_tokens UInt32 DEFAULT 0 AFTER output_tokens;
ALTER TABLE llm_log ADD COLUMN IF NOT EXISTS cache_write_tokens UInt32 DEFAULT 0 AFTER cache_read_tokens;

-- The user that runs SQL written by the AI. Read-only, limited time and rows, and FINAL is applied
-- to every table automatically. CONST means a query can't change these.
-- (Our code also wraps every query in LIMIT 1000; the row limit here is the backstop.)
-- setup.ts fills in the password from CLICKHOUSE_EXPLORER_PASSWORD.
CREATE USER OR REPLACE explorer IDENTIFIED BY '{explorer_password}'
SETTINGS
    readonly = 2,
    max_execution_time = 5 CONST,
    max_result_rows = 1000 CONST,
    result_overflow_mode = 'throw' CONST,
    final = 1 CONST;

-- It can read only these tables and columns. Nothing else: no other tables, no system tables,
-- no files or URLs.
GRANT SELECT(vendor_id, pickup_at, dropoff_at, pu_zone_id, do_zone_id, passenger_count, ratecode_id,
             payment_type, trip_distance, fare_amount, tip_amount, total_amount)
    ON analytics.trips TO explorer;
GRANT SELECT(zone_id, borough, zone, service_zone) ON analytics.zones TO explorer;
GRANT SELECT(day, pu_zone_id, trips, revenue) ON analytics.zone_daily TO explorer;
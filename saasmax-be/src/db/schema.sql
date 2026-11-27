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
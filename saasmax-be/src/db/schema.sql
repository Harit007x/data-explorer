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
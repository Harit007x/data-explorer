// The tables and columns the AI may use. One list, used for the prompt and the allow-list.
// The database grants in schema.sql must match it.

export const EXPOSED_TABLES = {
  trips: {
    about: "One row per yellow taxi trip, January 2024 (New York).",
    columns: {
      pickup_at: "DateTime, when the trip started",
      dropoff_at: "DateTime, when the trip ended",
      pu_zone_id: "UInt16, pickup zone (join zones.zone_id for the name)",
      do_zone_id: "UInt16, dropoff zone (join zones.zone_id for the name)",
      trip_distance: "Float32, miles",
      fare_amount: "Decimal(10,2), meter fare in USD",
      tip_amount: "Decimal(10,2), tip in USD",
      total_amount: "Decimal(10,2), total charged in USD",
      passenger_count: "Nullable(UInt8)",
      payment_type:
        "UInt8: 0 flex fare, 1 card, 2 cash, 3 no charge, 4 dispute, 5 unknown, 6 voided",
      ratecode_id:
        "Nullable(UInt8): 1 standard, 2 JFK, 3 Newark, 4 Nassau/Westchester, 5 negotiated, 6 group",
      vendor_id: "UInt8, taxi technology provider",
    },
  },
  zones: {
    about: "Taxi zone names. 265 rows.",
    columns: {
      zone_id: "UInt16",
      zone: "String, zone name, e.g. 'JFK Airport'",
      borough: "String: Manhattan, Queens, Brooklyn, Bronx, Staten Island, EWR",
      service_zone: "String",
    },
  },
  zone_daily: {
    about:
      "Pre-computed totals per day and pickup zone. Faster than trips for revenue by zone/day.",
    columns: {
      day: "Date",
      pu_zone_id: "UInt16, pickup zone (join zones.zone_id for the name)",
      trips: "UInt64, number of trips",
      revenue: "Decimal(38,2), sum of total_amount in USD",
    },
  },
} as const;

export const ALLOWED_TABLES = new Set(Object.keys(EXPOSED_TABLES));

/** The tables written out for the prompt. */
export const schemaText = () =>
  Object.entries(EXPOSED_TABLES)
    .map(([table, { about, columns }]) => {
      const cols = Object.entries(columns).map(([name, type]) => `  - ${name}: ${type}`);
      return [`${table}: ${about}`, ...cols].join("\n");
    })
    .join("\n\n");

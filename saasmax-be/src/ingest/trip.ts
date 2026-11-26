// One taxi trip: clean a raw row, check it against the row rules, and give it a trip ID.
// Used by the initial load and by the worker, so a row gets the same ID either way.
import { createHash } from "node:crypto";

/** A row as it comes in: from the Parquet file, or from SQS as JSON. */
export type RawTrip = Record<string, unknown>;

/** A trip as stored in the `trips` table. Times are "YYYY-MM-DD hh:mm:ss". */
export type Trip = {
  trip_id: string;
  vendor_id: number;
  pickup_at: string;
  dropoff_at: string;
  pu_zone_id: number;
  do_zone_id: number;
  passenger_count: number | null;
  ratecode_id: number | null;
  payment_type: number;
  trip_distance: number;
  fare_amount: number;
  tip_amount: number;
  total_amount: number;
};

export type TripResult = { ok: true; trip: Trip } | { ok: false; reason: string };

const MAX_DISTANCE_MILES = 100;

/** A number, or null if missing or not a number. Handles BigInt from Parquet. */
const toNumber = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** A whole number of 0 or more, or null. */
const toId = (v: unknown): number | null => {
  const n = toNumber(v);
  return n !== null && Number.isInteger(n) && n >= 0 ? n : null;
};

/** "YYYY-MM-DD hh:mm:ss", or null. Keeps the clock time exactly as written in the source. */
const toTime = (v: unknown): string | null => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : toTime(v.toISOString());
  if (typeof v !== "string") return null;
  const m = v.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})/);
  return m ? `${m[1]} ${m[2]}` : null;
};

/** The idempotency key: the same trip always hashes to the same ID. */
export const tripId = (t: Omit<Trip, "trip_id">): string =>
  createHash("sha256")
    .update(
      [
        t.vendor_id,
        t.pickup_at,
        t.dropoff_at,
        t.pu_zone_id,
        t.do_zone_id,
        t.trip_distance,
        t.fare_amount,
      ].join("|")
    )
    .digest("hex");

/**
 * Clean a raw row and check the row rules. `month` is the file's month, e.g. "2024-01".
 * Returns the trip, or the first rule it breaks.
 */
export const toTrip = (raw: RawTrip, month: string): TripResult => {
  const vendor_id = toId(raw.VendorID);
  const pickup_at = toTime(raw.tpep_pickup_datetime);
  const dropoff_at = toTime(raw.tpep_dropoff_datetime);
  const pu_zone_id = toId(raw.PULocationID);
  const do_zone_id = toId(raw.DOLocationID);
  const payment_type = toId(raw.payment_type);
  const trip_distance = toNumber(raw.trip_distance);
  const fare_amount = toNumber(raw.fare_amount);
  const tip_amount = toNumber(raw.tip_amount);
  const total_amount = toNumber(raw.total_amount);

  // Rule 6: everything we count or chart must be present.
  if (
    vendor_id === null ||
    pickup_at === null ||
    dropoff_at === null ||
    pu_zone_id === null ||
    do_zone_id === null ||
    payment_type === null ||
    trip_distance === null ||
    fare_amount === null ||
    tip_amount === null ||
    total_amount === null
  ) {
    return { ok: false, reason: "missing field" };
  }

  // Rule 1: pickup must be in the file's month.
  if (!pickup_at.startsWith(month)) return { ok: false, reason: "pickup outside month" };
  // Rule 2: fare and total must be 0 or more.
  if (fare_amount < 0 || total_amount < 0) return { ok: false, reason: "negative money" };
  // Rule 3: distance must be above 0.
  if (trip_distance <= 0) return { ok: false, reason: "zero distance" };
  // Rule 4: distance must be 100 miles or less.
  if (trip_distance > MAX_DISTANCE_MILES) return { ok: false, reason: "distance too long" };
  // Rule 5: dropoff must be after pickup. Same format, so text order is time order.
  if (dropoff_at <= pickup_at) return { ok: false, reason: "dropoff not after pickup" };

  const clean = {
    vendor_id,
    pickup_at,
    dropoff_at,
    pu_zone_id,
    do_zone_id,
    passenger_count: toId(raw.passenger_count),
    ratecode_id: toId(raw.RatecodeID),
    payment_type,
    trip_distance,
    fare_amount,
    tip_amount,
    total_amount,
  };
  return { ok: true, trip: { trip_id: tripId(clean), ...clean } };
};

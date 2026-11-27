import type { Request, Response } from "express";
import { db } from "../lib/clickhouse";

const query = `SELECT
  count()                       AS trips,
  max(pickup_at)                AS latest_pickup,
  round(sum(total_amount), 2)   AS revenue,
  round(avg(trip_distance), 2)  AS avg_distance
FROM trips FINAL`;

type StatsRow = { trips: string; latest_pickup: string; revenue: number; avg_distance: number };

/** GET /api/stats — headline numbers for the dashboard. */
export const getStats = async (_req: Request, res: Response) => {
  const result = await db.query({ query, format: "JSONEachRow" });
  const [row] = await result.json<StatsRow>();

  res.json({
    success: true,
    data: {
      trips: Number(row.trips),
      latestPickup: row.latest_pickup,
      revenue: Number(row.revenue),
      avgDistance: Number(row.avg_distance),
    },
  });
};

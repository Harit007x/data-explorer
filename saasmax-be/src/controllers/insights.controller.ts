import type { Request, Response } from "express";
import { queryRows } from "../lib/clickhouse";

type HourRow = { hour: number; avgDistance: number; avgFare: number };
type ZoneRow = { zone: string; borough: string; revenue: number; trips: number };
type DayRow = { day: string; trips: number; pctChange: number | null };

/** GET /api/insights/hourly */
export const getHourly = async (_req: Request, res: Response) => {
  const data = await queryRows<HourRow>(`
    SELECT
      toHour(pickup_at)            AS hour,
      round(avg(trip_distance), 2) AS avgDistance,
      round(avg(fare_amount), 2)   AS avgFare
    FROM trips FINAL
    GROUP BY hour
    ORDER BY hour`);
  res.json({ success: true, data });
};

/** GET /api/insights/top-zones */
export const getTopZones = async (_req: Request, res: Response) => {
  const data = await queryRows<ZoneRow>(`
    SELECT
      z.zone                        AS zone,
      z.borough                     AS borough,
      round(sum(d.revenue), 2) AS revenue,
      sum(d.trips)             AS trips
    FROM zone_daily AS d
    JOIN zones AS z ON z.zone_id = d.pu_zone_id
    GROUP BY zone, borough
    ORDER BY revenue DESC
    LIMIT 10`);
  res.json({ success: true, data });
};

/** GET /api/insights/daily */
export const getDaily = async (_req: Request, res: Response) => {
  const data = await queryRows<DayRow>(`
    SELECT
      day,
      trips,
      round((trips - prev) / nullIf(prev, 0) * 100, 1) AS pctChange
    FROM (
      SELECT
        toDate(pickup_at)                       AS day,
        count()                                 AS trips,
        lagInFrame(count()) OVER (ORDER BY day) AS prev
      FROM trips FINAL
      GROUP BY day
    )
    ORDER BY day`);
  res.json({ success: true, data });
};

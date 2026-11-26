import type { Request, Response } from "express";

/** GET /api/health — the process is up. Add a database ping here once there is a database. */
export const getHealth = (_req: Request, res: Response) => {
  res.json({ success: true, data: { status: "ok", uptime: process.uptime() } });
};

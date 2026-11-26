import type { Response } from "express";
import rateLimit from "express-rate-limit";

const tooMany = (res: Response) =>
  res.status(429).json({
    success: false,
    message: "Too many requests. Wait a little and try again.",
    code: "RATE_LIMITED",
  });

/**
 * A limiter: at most `limit` requests per `minutes`, per client IP. Put one on a route that is
 * expensive to serve (an LLM call, say): `router.post("/ask", limiter(1, 20), ...)`.
 */
export const limiter = (minutes: number, limit: number) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => tooMany(res),
  });

/** Every /api request: far above what a person clicking around sends, it bounds a script in a loop. */
export const apiLimit = limiter(1, 600);

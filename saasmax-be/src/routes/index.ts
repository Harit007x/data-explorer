import { Router } from "express";
import { z } from "zod";
import { getHealth } from "../controllers/health.controller";
import { postQuery } from "../controllers/query.controller";
import { validate } from "../middlewares/validate";
import { limiter } from "../lib/rate-limit";
import { getStats } from "../controllers/stats.controller";
import { getDaily, getHourly, getTopZones } from "../controllers/insights.controller";

/** Every /api route. Add a feature's routes here: `router.use("/query", queryRouter)`. */
export const router = Router();

router.get("/health", getHealth);
router.get("/stats", getStats);
router.get("/insights/hourly", getHourly);
router.get("/insights/top-zones", getTopZones);
router.get("/insights/daily", getDaily);
// Each question costs Anthropic credit, so at most 5 per minute per visitor.
router.post(
  "/query",
  limiter(1, 5),
  validate(z.object({ body: z.object({ question: z.string().trim().min(1).max(500) }) })),
  postQuery
);

// Anything else under /api is a JSON 404, not Express's HTML page.
router.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `No route for ${req.method} ${req.baseUrl}${req.path}`,
    code: "NOT_FOUND",
  });
});

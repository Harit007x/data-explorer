import express from "express";
import cors from "cors";
import { router } from "./routes";
import { errorHandler } from "./middlewares/error-handler";
import { frontendUrl } from "./lib/config";
import { apiLimit } from "./lib/rate-limit";

/**
 * Builds the Express app: middleware in the order every request passes through it, then the
 * routes, then the error handler. Starting the server is `server.ts`'s job, so tests (and other
 * entry points, such as a queue worker) can import the app without opening a port.
 */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // Behind a hosting proxy, use the visitor's IP from X-Forwarded-For for rate limits. The value is
  // the number of proxy hops: Railway has 2 ("visitor, edge proxy"), so TRUST_PROXY=2 there.
  if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));

  // One line per request: time, method, path.
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });

  app.use(cors({ origin: frontendUrl() }));
  app.use(express.json({ limit: "1mb" }));

  app.use("/api", apiLimit, router);

  app.use(errorHandler);
  return app;
}

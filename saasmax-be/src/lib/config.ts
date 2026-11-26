// Settings read from the environment, in one place.

/** The product's name, in logs and messages. */
export const appName = () => process.env.APP_NAME?.trim() || "SaaSMax";

/** The web app's origin, without a trailing slash: the only origin CORS allows. */
export const frontendUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");

export const isProduction = () => process.env.NODE_ENV === "production";

/** How to reach ClickHouse. Defaults match docker-compose.yaml. */
export const clickhouseConfig = () => ({
  url: process.env.CLICKHOUSE_URL || "http://localhost:8123",
  username: process.env.CLICKHOUSE_USER || "admin",
  password: process.env.CLICKHOUSE_PASSWORD || "admin",
  database: process.env.CLICKHOUSE_DB || "analytics",
});

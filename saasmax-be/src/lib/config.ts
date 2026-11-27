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

/** The read-only ClickHouse user that runs SQL written by the AI (created in schema.sql). */
export const explorerConfig = () => ({
  ...clickhouseConfig(),
  username: process.env.CLICKHOUSE_EXPLORER_USER || "explorer",
  password: process.env.CLICKHOUSE_EXPLORER_PASSWORD || "explorer",
});

/** The Claude model that writes SQL and summaries. The API key comes from ANTHROPIC_API_KEY. */
export const claudeModel = () => process.env.CLAUDE_MODEL || "claude-haiku-5-5";

/** How to reach SQS. Without SQS_ENDPOINT the client talks to real AWS. */
export const sqsConfig = () => ({
  region: process.env.AWS_REGION || "us-east-1",
  endpoint: process.env.SQS_ENDPOINT || undefined,
  queueUrl: process.env.SQS_QUEUE_URL || "http://localhost:9324/000000000000/trips",
});

/** Trips from this day of the month on are streamed live; earlier days are loaded at the start. */
export const streamFromDay = () => Number(process.env.STREAM_FROM_DAY) || 25;

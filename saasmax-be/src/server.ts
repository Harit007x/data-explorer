// Load .env before any other module reads process.env.
import "dotenv-flow/config";
import { createApp } from "./app";
import { appName } from "./lib/config";

/** Entry point: starts the HTTP server and shuts it down cleanly on Ctrl+C or a stop signal. */
const PORT = Number(process.env.PORT) || 5000;

const server = createApp().listen(PORT, () => {
  console.log(`✅ ${appName()} API running on http://localhost:${PORT}`);
});

const shutdown = () => {
  console.log("🛑 Shutting down server...");
  server.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

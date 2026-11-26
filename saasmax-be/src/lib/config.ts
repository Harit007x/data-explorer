// Settings read from the environment, in one place.

/** The product's name, in logs and messages. */
export const appName = () => process.env.APP_NAME?.trim() || "SaaSMax";

/** The web app's origin, without a trailing slash: the only origin CORS allows. */
export const frontendUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");

export const isProduction = () => process.env.NODE_ENV === "production";

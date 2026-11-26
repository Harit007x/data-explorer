import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../lib/http";
import { isProduction } from "../lib/config";

/**
 * Turns every error into the API's error shape: `{ success: false, message, code? }`.
 *
 * - zod validation failure  → 400 VALIDATION_ERROR, with the issues
 * - malformed JSON body     → 400 BAD_JSON
 * - HttpError               → its own status, message and code
 * - anything else           → 500 (message hidden in production: it is a bug, not for the user)
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (!isProduction()) console.error(`${req.method} ${req.path}:`, err);

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation Error",
      code: "VALIDATION_ERROR",
      errors: err.issues,
    });
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ success: false, message: "Invalid JSON body", code: "BAD_JSON" });
    return;
  }

  if (err instanceof HttpError) {
    res
      .status(err.statusCode)
      .json({ success: false, message: err.message, ...(err.code && { code: err.code }) });
    return;
  }

  res.status(500).json({
    success: false,
    message: isProduction() ? "Internal Server Error" : String(err?.message ?? err),
    code: "INTERNAL",
  });
};

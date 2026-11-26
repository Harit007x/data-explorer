import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

/**
 * Validates `{ body, query, params }` against a zod schema before the controller runs. The parsed
 * body replaces `req.body`, so controllers see clean values; a failure goes to the error handler
 * as a 400. Usage: `validate(z.object({ body: z.object({ question: z.string().min(1) }) }))`.
 */
export const validate =
  (schema: ZodType) => async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = (await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      })) as { body?: unknown };
      if (parsed.body !== undefined) req.body = parsed.body;
      next();
    } catch (error) {
      next(error);
    }
  };

/**
 * An expected error with an HTTP status and a named code. Throw it from a controller and the
 * error handler answers `{ success: false, message, code }` with that status.
 */
export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = (what: string) => new HttpError(404, `${what} not found`, "NOT_FOUND");

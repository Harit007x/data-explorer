/**
 * The one way the web app talks to the API.
 *
 * - `apiGet` / `apiPost`: a JSON request and its `data`; a failure throws `ApiError`.
 * - `streamPost`: a request whose answer arrives as server-sent events (an LLM reply, say).
 *
 * Every API response has the same shape: `{ success: true, data }` or
 * `{ success: false, message, code? }` (see the API's error handler).
 */

/** The API's base URL, e.g. http://localhost:5000/api (VITE_API_BASE_URL in .env). */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");

/** A request the API refused or could not answer: its status, and its error code and message. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Reads an error response's body into an ApiError (a network failure has status 0). */
async function toApiError(response: Response) {
  const body = (await response.json().catch(() => null)) as { code?: string; message?: string } | null;
  return new ApiError(response.status, body?.code ?? null, body?.message ?? "Request failed");
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new ApiError(0, "NETWORK", "Can't reach the API. Is it running?");
  }
  if (!response.ok) throw await toApiError(response);
  return ((await response.json()) as { data: T }).data;
}

export const apiGet = <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal });

export const apiPost = <T>(path: string, body: unknown, signal?: AbortSignal) =>
  request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

/**
 * POSTs `body` and hands each server-sent event to `onEvent` as it arrives (EventSource cannot
 * POST, so this reads the stream itself). The API sends `event: <name>\ndata: <json>\n\n`.
 * Resolves when the stream ends; throws ApiError if it never started.
 */
export async function streamPost(
  path: string,
  body: unknown,
  onEvent: (event: string, data: unknown) => void,
  signal?: AbortSignal,
) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { Accept: "text/event-stream", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok || !response.body) throw await toApiError(response);

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    // Events are separated by a blank line.
    for (let end = buffer.indexOf("\n\n"); end >= 0; end = buffer.indexOf("\n\n")) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const event = /^event: (.*)$/m.exec(block)?.[1] ?? "message";
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (data !== undefined) onEvent(event, JSON.parse(data));
    }
  }
}

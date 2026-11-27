import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/api";

/** How often the dashboard reloads its data, so streamed trips show up. */
export const LIVE_REFRESH_MS = 5000;

/**
 * Calls a service function on mount and returns its data, loading and error.
 * With `refreshMs`, calls it again every `refreshMs` milliseconds, keeping the old data on screen meanwhile.
 */
export function useApi<T>(fetcher: (signal: AbortSignal) => Promise<T>, refreshMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const load = () =>
      fetcher(controller.signal)
        .then(result => {
          setData(result);
          setError(null);
        })
        .catch(err => { if (!controller.signal.aborted) setError(err); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });

    load();
    const timer = refreshMs ? setInterval(load, refreshMs) : undefined;

    return () => {
      controller.abort(); // user left the page → cancel the request
      clearInterval(timer);
    };
  }, [fetcher, refreshMs]);

  return { data, loading, error };
}

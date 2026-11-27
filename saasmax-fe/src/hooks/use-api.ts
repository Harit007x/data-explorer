import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/api";

/** Calls a service function once on mount; returns its data, loading and error. */
export function useApi<T>(fetcher: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetcher(controller.signal)
      .then(setData)
      .catch(err => { if (!controller.signal.aborted) setError(err); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [fetcher]);

  return { data, loading, error };
}

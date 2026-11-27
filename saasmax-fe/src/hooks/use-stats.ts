import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/api";
import { getStats, type Stats } from "@/services/stats.service";

export const useStats = () => {
    const [data, setData] = useState<Stats | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const controller = new AbortController();
        getStats(controller.signal)
            .then(setData)
            .catch(err => { if (!controller.signal.aborted) setError(err); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort(); // user left the page → cancel the request
    }, []);

    return { data, loading, error };
}
import { apiGet } from "@/lib/api";

export type Stats = {
    trips: number;
    latestPickup: string;
    revenue: number;
    avgDistance: number;
}

export const getStats = (signal?: AbortSignal) => apiGet<Stats>("/stats", signal);
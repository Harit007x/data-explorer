import { apiGet } from "@/lib/api";

export type HourRow = { hour: number; avgDistance: number; avgFare: number };
export type ZoneRow = { zone: string; borough: string; revenue: number; trips: number };
export type DayRow = { day: string; trips: number; pctChange: number | null };

export const getHourly = (signal?: AbortSignal) => apiGet<HourRow[]>("/insights/hourly", signal);
export const getTopZones = (signal?: AbortSignal) => apiGet<ZoneRow[]>("/insights/top-zones", signal);
export const getDaily = (signal?: AbortSignal) => apiGet<DayRow[]>("/insights/daily", signal);

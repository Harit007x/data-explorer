import { getDaily, getHourly, getTopZones } from "@/services/insights.service";
import { LIVE_REFRESH_MS, useApi } from "./use-api";

export const useHourly = () => useApi(getHourly, LIVE_REFRESH_MS);
export const useTopZones = () => useApi(getTopZones, LIVE_REFRESH_MS);
export const useDaily = () => useApi(getDaily, LIVE_REFRESH_MS);

import { getDaily, getHourly, getTopZones } from "@/services/insights.service";
import { useApi } from "./use-api";

export const useHourly = () => useApi(getHourly);
export const useTopZones = () => useApi(getTopZones);
export const useDaily = () => useApi(getDaily);

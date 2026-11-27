import { getStats } from "@/services/stats.service";
import { LIVE_REFRESH_MS, useApi } from "./use-api";

export const useStats = () => useApi(getStats, LIVE_REFRESH_MS);

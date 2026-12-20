import { IOStockCharts, LowStockAlert, Stats } from "../helpers/declarations";
import axios from "axios";
import { API_BASE_URL as apiBase } from "../config/api";

export const GetDashboardStats = async (): Promise<Stats | null> => {
  try {
    const reponse = await axios.get<Stats>(
      `${apiBase}/Api/Dashboard/GetDashboardStats`
    );
    return reponse.data;
  } catch (error) {
    console.error("Error in GetDashboardStats:", error);
    return null;
  }
};

export const GetLowStockAlerts = async (
  threshold = 10
): Promise<LowStockAlert[]> => {
  try {
    const response = await axios.get<LowStockAlert[]>(
      `${apiBase}/Api/Dashboard/GetLowStockAlerts?threshold=${threshold}`
    );
    return response.data;
  } catch (error) {
    console.error("Error in GetLowStockAlerts:", error);
    return [];
  }
};

export const GetExitProgress = async (): Promise<IOStockCharts[]> => {
  try {
    const reponse = await axios.get<IOStockCharts[]>(
      `${apiBase}/Api/Dashboard/GetExitProgress`
    );

    return reponse.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || "Failed to load exit progress");
  }
};

export const GetEntryProgress = async (): Promise<IOStockCharts[]> => {
  try {
    const reponse = await axios.get<IOStockCharts[]>(
      `${apiBase}/Api/Dashboard/GetEntriesProgress`
    );

    return reponse.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || "Failed to load entry progress");
  }
};

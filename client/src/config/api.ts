const rawApiUrl = process.env.REACT_APP_API_URL || "";

export const API_BASE_URL = rawApiUrl.replace(/\/+$/, "");

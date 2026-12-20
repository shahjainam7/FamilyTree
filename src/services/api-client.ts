import axios, { type AxiosError } from "axios";

/**
 * Centralized Axios client for the FastAPI backend.
 * Reads configuration from Vite environment variables so we can switch
 * between mock mode and the live API without touching UI components.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export const USE_MOCK_API =
  String(import.meta.env.VITE_USE_MOCK_API ?? "true").toLowerCase() !== "false";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token =
    localStorage.getItem("familyroots_access_token") ??
    sessionStorage.getItem("familyroots_access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ detail?: string; message?: string }>) => {
    const message =
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message ||
      "Something went wrong while communicating with the server.";

    return Promise.reject(new Error(message));
  }
);

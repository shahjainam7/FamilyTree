import axios, { type AxiosError } from "axios";

/**
 * Centralized Axios client for the FastAPI backend.
 * Reads configuration from Vite environment variables so we can switch
 * between mock mode and the live API without touching UI components.
 */
const rawApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const isLocalHost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

// When opened via a public tunnel (e.g. ngrok HTTPS), route through Vite's
// /api proxy so the browser avoids CORS and loopback/mixed-content blocks.
export const API_BASE_URL =
  !isLocalHost && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(rawApiBaseUrl)
    ? "/api"
    : rawApiBaseUrl;

export const USE_MOCK_API =
  String(import.meta.env.VITE_USE_MOCK_API ?? "true").toLowerCase() !== "false";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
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
    if (error.response?.status === 401 && !USE_MOCK_API) {
      localStorage.removeItem("familyroots_access_token");
      localStorage.removeItem("familyroots_auth_user");
      sessionStorage.removeItem("familyroots_access_token");
      sessionStorage.removeItem("familyroots_auth_user");
      if (window.location.pathname !== "/login" && window.location.pathname !== "/register") {
        window.location.href = "/login";
      }
    }

    const message =
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message ||
      "Something went wrong while communicating with the server.";

    return Promise.reject(new Error(message));
  }
);

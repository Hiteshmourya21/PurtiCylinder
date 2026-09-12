import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { adminTokenStorage } from "./tokenStorage";
import type { ApiErrorBody } from "@/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api";

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: { "Content-Type": "application/json" },
});

axiosInstance.interceptors.request.use((config) => {
  const token = adminTokenStorage.getAccessToken();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

// Single-flight refresh: concurrent 401s trigger exactly one /auth/refresh call.
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refreshToken = adminTokenStorage.getRefreshToken();
  if (!refreshToken) throw new Error("No refresh token available");

  const response = await axios.post<{ accessToken: string; refreshToken: string }>(
    `${API_BASE_URL}${"/auth/refresh"}`,
    { refreshToken },
  );
  adminTokenStorage.save(response.data.accessToken, response.data.refreshToken);
  return response.data.accessToken;
}

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;

    const isAuthRoute = originalRequest?.url?.includes("/auth/login") || originalRequest?.url?.includes("/auth/refresh");

    if (error.response?.status === 401 && originalRequest && !originalRequest._retried && !isAuthRoute) {
      originalRequest._retried = true;
      try {
        refreshPromise ??= refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
        const newAccessToken = await refreshPromise;
        originalRequest.headers.set("Authorization", `Bearer ${newAccessToken}`);
        return axiosInstance(originalRequest);
      } catch {
        adminTokenStorage.clear();
        if (typeof window !== "undefined") {
          // A hard navigation is deliberate here, not an oversight: this runs
          // inside an axios interceptor (no React tree, so no useRouter), and
          // a full reload is exactly what we want on a hard auth failure — it
          // guarantees the Redux store and React Query cache both reset
          // rather than leaving stale authenticated data in memory.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = "/admin/login";
        }
      }
    }

    return Promise.reject(error);
  },
);

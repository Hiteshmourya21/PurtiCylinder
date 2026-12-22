import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import {
  adminTokenStorage,
  userTokenStorage,
  deliveryTokenStorage,
  utilityTokenStorage,
  type TokenStorage,
} from "./tokenStorage";
import type { ApiErrorBody } from "@/types";
import { ensureServerAwake, markServerAnswered } from "./serverWake";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api";

// One axios instance per portal (own token storage, own hard-auth-failure
// redirect target) so /admin, /user, /delivery stay fully isolated sessions
// in the same browser — see tokenStorage.ts.
export function createApiClient(tokenStorage: TokenStorage, loginPath: string) {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 15_000,
    headers: { "Content-Type": "application/json" },
  });

  instance.interceptors.request.use(async (config) => {
    await ensureServerAwake(API_BASE_URL);
    const token = tokenStorage.getAccessToken();
    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    }
    return config;
  });

  // Single-flight refresh: concurrent 401s trigger exactly one /auth/refresh call.
  let refreshPromise: Promise<string> | null = null;

  async function refreshAccessToken(): Promise<string> {
    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) throw new Error("No refresh token available");

    const response = await axios.post<{ accessToken: string; refreshToken: string }>(
      `${API_BASE_URL}${"/auth/refresh"}`,
      { refreshToken },
    );
    tokenStorage.save(response.data.accessToken, response.data.refreshToken);
    return response.data.accessToken;
  }

  instance.interceptors.response.use(
    (response) => {
      markServerAnswered();
      return response;
    },
    async (error: AxiosError<ApiErrorBody>) => {
      if (error.response) markServerAnswered();
      const originalRequest = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;

      const isAuthRoute =
        originalRequest?.url?.includes("/auth/login") || originalRequest?.url?.includes("/auth/refresh");

      if (error.response?.status === 401 && originalRequest && !originalRequest._retried && !isAuthRoute) {
        originalRequest._retried = true;
        try {
          refreshPromise ??= refreshAccessToken().finally(() => {
            refreshPromise = null;
          });
          const newAccessToken = await refreshPromise;
          originalRequest.headers.set("Authorization", `Bearer ${newAccessToken}`);
          return instance(originalRequest);
        } catch (refreshError) {
          // Only a definitive rejection from the backend (refresh token is
          // actually invalid/expired/revoked) means "log this user out."
          // Anything else — no network, a timeout, a 5xx, a 429 — is a
          // transient failure that says nothing about whether the refresh
          // token itself is still good, so the session must survive it:
          // wiping tokens here on e.g. a Railway cold-start timeout or a
          // brief mobile-network drop was forcing a full logout mid-session
          // for reasons that had nothing to do with the refresh token's
          // actual validity — exactly the "logged out again after some
          // time" symptom this was meant to prevent in the first place.
          const status = axios.isAxiosError(refreshError) ? refreshError.response?.status : undefined;
          const isDefinitiveAuthFailure = status === 401 || status === 403;
          if (isDefinitiveAuthFailure) {
            tokenStorage.clear();
            if (typeof window !== "undefined") {
              // A hard navigation is deliberate here, not an oversight: this runs
              // inside an axios interceptor (no React tree, so no useRouter), and
              // a full reload is exactly what we want on a hard auth failure — it
              // guarantees the Redux store and React Query cache both reset
              // rather than leaving stale authenticated data in memory.
               
              window.location.href = loginPath;
            }
          }
        }
      }

      return Promise.reject(error);
    },
  );

  return instance;
}

export const adminApiClient = createApiClient(adminTokenStorage, "/admin/login");
export const userApiClient = createApiClient(userTokenStorage, "/user/login");
export const deliveryApiClient = createApiClient(deliveryTokenStorage, "/delivery/login");
export const utilityApiClient = createApiClient(utilityTokenStorage, "/utility/login");

// Kept as the admin client's name for zero churn across the (large) existing
// admin hooks/components that import `axiosInstance` directly.
export const axiosInstance = adminApiClient;
